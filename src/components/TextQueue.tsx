import { useEffect, useMemo, useState } from 'react'
import type { StoreConfig } from '../data/githubStore'
import { googleToken, useGoogle } from '../data/googleAuth'
import { addedTexts, countToday, doneToday, loadQueue, progressOf, runJobs, saveSkips, skippedTexts, stopRun, useRun, type Job, type QueueGroup, type SkipMap } from '../data/textQueue'
import { saveText, type TextEntry } from '../data/textStore'
import type { Book } from '../types/book'
import { GoogleSignIn } from './GoogleSignIn'

const vi = (n: number) => n.toLocaleString('vi-VN')
const AMOUNTS = [5, 10, 20, 40]
const PICK = 'pochacco-library:text-pick'
const KIND = { scan: 'Chỉ có ảnh quét, cần nhận dạng chữ trước', broken: 'Lớp chữ hoặc tệp bị hỏng', access: 'Tệp chưa chia sẻ bằng đường liên kết' } as const

const keepAwake = async () => {
  try {
    return await navigator.wakeLock?.request('screen')
  } catch {
    return undefined
  }
}

/** Sách chọn sẵn, bóc chữ dần mỗi ngày một ít. */
export function TextQueue({ cfg, books, entries, driveApiKey, googleClientId }: { cfg: StoreConfig; books: Book[]; entries: Map<string, TextEntry>; driveApiKey: string; googleClientId?: string }) {
  const run = useRun()
  const signedIn = useGoogle() !== null
  const [groups, setGroups] = useState<QueueGroup[] | null>(null)
  const [skip, setSkip] = useState<SkipMap>({})
  const [error, setError] = useState<string | null>(null)
  const [pick, setPick] = useState<{ group: string; amount: number }>(() => {
    try {
      return { group: '', amount: 10, ...JSON.parse(localStorage.getItem(PICK) ?? '{}') }
    } catch {
      return { group: '', amount: 10 }
    }
  })
  const choose = (p: Partial<typeof pick>) => {
    const next = { ...pick, ...p }
    setPick(next)
    try {
      localStorage.setItem(PICK, JSON.stringify(next))
    } catch {
      /* bỏ qua */
    }
  }
  const [tries, setTries] = useState(0)
  useEffect(() => {
    let live = true
    loadQueue(cfg)
      .then((r) => {
        if (!live) return
        setGroups(r.groups)
        setSkip(r.skip)
        setError(null)
      })
      .catch((e: Error) => live && setError(e.message))
    return () => {
      live = false
    }
  }, [cfg, tries])

  const byId = useMemo(() => new Map(books.map((b) => [b.id, b])), [books])
  const allSkip = { ...skip, ...skippedTexts() }
  const have = (id: string) => entries.has(id) || addedTexts().has(id)
  const sum = groups ? progressOf(groups, byId, have, allSkip) : null
  const rows = groups?.map((g) => ({ g, p: progressOf([g], byId, have, allSkip) })) ?? []
  const chosen = rows.find((r) => r.g.id === pick.group)?.p ?? sum
  if (error)
    return (
      <p className="error" role="alert">
        Không tải được danh sách chọn sẵn: {error}{' '}
        <button type="button" className="link" onClick={() => setTries((n) => n + 1)}>
          Thử lại
        </button>
      </p>
    )
  if (!sum || !chosen || !sum.total) return null

  const start = async (jobs: Job[]) => {
    const { readPdfText } = await import('../data/indexPdf')
    const lock = await keepAwake()
    await runJobs(jobs, {
      needSignIn: () => !!googleClientId && !googleToken(),
      read: (j, on, stop) => readPdfText({ fileId: j.fileId, resourceKey: j.holding.resourceKey }, driveApiKey, on, stop),
      save: async (j, text) => {
        const e = await saveText(cfg, j.fileId, text, j.book.title)
        countToday()
        return e
      },
      // Không ghi được thì thôi: lần sau thử lại cuốn này rồi ghi.
      skip: (j, s) => saveSkips(cfg, { [j.fileId]: s }).then(() => undefined, () => undefined),
    })
    void lock?.release().catch(() => undefined)
  }
  const retry = (ids: string[]) => {
    const drop = (m: SkipMap) => Object.fromEntries(Object.entries(m).filter(([k]) => !ids.includes(k)))
    for (const id of ids) delete skippedTexts()[id]
    setSkip(drop)
    void saveSkips(cfg, {}, ids).catch(() => undefined)
  }
  const n = Math.min(pick.amount, chosen.left.length)
  const today = doneToday()
  const skipped = groups!.flatMap((g) => g.books).flatMap((id) => {
    const b = byId.get(id)
    const f = b?.holdings.find((h) => h.kind === 'ebook' && !!h.fileId && !!allSkip[h.fileId] && !have(h.fileId))
    return b && f?.kind === 'ebook' ? [{ b, fileId: f.fileId!, s: allSkip[f.fileId!] }] : []
  })
  const pct = (x: number) => `${(x / sum.total) * 100}%`
  const goBtn = (label: string) => (
    <button type="button" onClick={() => void start(chosen.left.slice(0, n))}>
      {label}
    </button>
  )

  return (
    <section className="text-queue" aria-label="Bóc chữ mỗi ngày">
      <h3>Mỗi ngày một ít</h3>
      <p className="muted small">
        {vi(sum.total)} cuốn chọn sẵn sát đề tài bạn hay viết. Chữ lưu lại sau từng cuốn, dừng lúc nào cũng được và lần sau làm tiếp.
      </p>
      <div className="tq-bar" role="img" aria-label={`${sum.done} cuốn đã có chữ, ${sum.skipped} cuốn không bóc được, còn ${sum.left.length}`}>
        <i style={{ width: pct(sum.done) }} />
        <i className="skip" style={{ width: pct(sum.skipped) }} />
      </div>
      <p className="tq-sum">
        <b>{vi(sum.done)}</b> cuốn đã có chữ, còn <b>{vi(sum.left.length)}</b>
        {sum.skipped > 0 && <>, {vi(sum.skipped)} không bóc được</>}
        {today > 0 && <span className="ok-text"> · Hôm nay đã thêm {vi(today)} cuốn</span>}
      </p>

      {run.running ? (
        <div className="text-progress" role="status">
          <p>
            Cuốn {run.i}/{run.n}: <b>{run.title}</b>
            {run.pages ? `, trang ${vi(run.page)}/${vi(run.pages)}` : ', đang mở tệp…'}
          </p>
          <progress max={run.pages || 1} value={run.page} aria-label="Tiến độ bóc chữ" />
          <button type="button" className="secondary small-btn" onClick={stopRun}>
            Dừng lại
          </button>
          <p className="muted small">Bạn có thể sang trang khác trong app để đọc hay viết, miễn là không đóng tab này.</p>
        </div>
      ) : (
        <>
          {run.paused && (
            <p className="tq-paused" role="alert">
              {run.paused.text}
            </p>
          )}
          {sum.left.length > 0 ? (
            <div className="tq-go">
              <label>
                Nhóm
                <select value={pick.group} onChange={(e) => choose({ group: e.target.value })}>
                  <option value="">Xen kẽ mọi nhóm (còn {sum.left.length})</option>
                  {rows.map(({ g, p }) => (
                    <option key={g.id} value={g.id} disabled={!p.left.length}>
                      {g.name} {p.left.length ? `(còn ${p.left.length})` : '(xong)'}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Mỗi lượt
                <select value={pick.amount} onChange={(e) => choose({ amount: Number(e.target.value) })}>
                  {AMOUNTS.map((a) => (
                    <option key={a} value={a}>
                      {a} cuốn
                    </option>
                  ))}
                </select>
              </label>
              {!chosen.left.length ? (
                <span className="muted">Nhóm này đã xong, chọn nhóm khác.</span>
              ) : googleClientId && !signedIn ? (
                <GoogleSignIn clientId={googleClientId} label={`Đăng nhập Google và làm ${n} cuốn`} onDone={() => void start(chosen.left.slice(0, n))} />
              ) : (
                goBtn(run.log.length ? `Làm tiếp ${n} cuốn` : `Làm ${n} cuốn`)
              )}
            </div>
          ) : (
            <p className="ok-text">Đã làm hết danh sách chọn sẵn.</p>
          )}
          {chosen.left.length > 0 && <p className="muted small">Tiếp theo: {chosen.left.slice(0, 3).map((j) => j.book.title).join('; ')}…</p>}
        </>
      )}
      {run.log.length > 0 && (
        <details open={!run.running || undefined}>
          <summary>
            Lượt này: {run.log.filter((x) => !x.note).length} cuốn đã thêm
            {run.log.some((x) => x.note) ? `, ${run.log.filter((x) => x.note).length} cuốn chưa được` : ''}
          </summary>
          <ul className="text-log">
            {run.log.map((x) => (
              <li key={x.fileId} className={x.note ? 'error' : ''}>
                {x.title}: {x.note ?? 'đã thêm ✓'}
              </li>
            ))}
          </ul>
        </details>
      )}
      <details>
        <summary>Tiến độ từng nhóm</summary>
        <ul className="tq-groups">
          {rows.map(({ g, p }) => (
            <li key={g.id}>
              <span>{g.name}</span>
              <span className="muted">
                {p.done}/{p.total}
                {p.skipped ? `, ${p.skipped} không bóc được` : ''}
              </span>
            </li>
          ))}
        </ul>
      </details>
      {skipped.length > 0 && !run.running && (
        <details>
          <summary>{skipped.length} cuốn không bóc được</summary>
          {(['access', 'scan', 'broken'] as const).map((k) => {
            const list = skipped.filter((x) => x.s.kind === k)
            return list.length ? (
              <div key={k} className="tq-skip">
                <p>
                  <b>{KIND[k]}</b>{' '}
                  <button type="button" className="link" onClick={() => retry(list.map((x) => x.fileId))}>
                    Đưa lại vào danh sách
                  </button>
                </p>
                <p className="small">{list.map((x) => x.b.title).join('; ')}</p>
              </div>
            ) : null
          })}
        </details>
      )}
    </section>
  )
}

/** Dòng nhỏ hiện ở các trang khác khi đang bóc chữ. */
export function TextQueueChip({ onOpen }: { onOpen: () => void }) {
  const run = useRun()
  if (!run.running && !run.paused) return null
  return (
    <button type="button" className={`tq-chip${run.paused ? ' paused' : ''}`} onClick={onOpen}>
      {run.running ? `Đang bóc chữ ${run.i}/${run.n}` : `Bóc chữ tạm dừng ở cuốn ${run.i}/${run.n}`}
    </button>
  )
}
