import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CATEGORY_GROUPS } from '../data/categories'
import { quoteLine } from '../data/quoteExport'
import { useGoogle } from '../data/googleAuth'
import { GoogleSignIn } from './GoogleSignIn'
import type { StoreConfig } from '../data/githubStore'
import { openAtPage } from '../data/lastPage'
import { bookSeries, compareSeriesEntries } from '../data/series'
import { addedTexts, pdfsOf, useRun } from '../data/textQueue'
import { TextQueue } from './TextQueue'
import { listTexts, loadText, localShas, saveText, type TextEntry } from '../data/textStore'
import { foldVi } from '../search/normalizeVi'
import { APPROX_MIN_WORDS, compileQuery, hitPage, queryWords, type TextHit, type TextResult } from '../search/textSearch'
import type { Ask, Reply } from '../search/textWorker'
import { nameToString, type Book, type EbookHolding } from '../types/book'
import { scanTextId } from '../data/scan'
import { CopyBtn, QuoteForm, type ExcerptActions } from './Quotes'

/** at = -1: bản số hóa sách giấy */
type Target = { book: Book; at: number; holding?: EbookHolding; entry: TextEntry }
type Group = Omit<Target, 'holding'> & { fileId: string } & TextResult
type Run = { q: string; approx: boolean; done: number; total: number; groups: Group[]; failed: string[]; running: boolean }

const EMPTY_RUN: Run = { q: '', approx: false, done: 0, total: 0, groups: [], failed: [], running: false }
// Giữ kết quả trong phiên: mở một trang sách rồi quay lại thì vẫn còn.
const memory: { cfg: StoreConfig | null; q: string; scope: string; run: Run } = { cfg: null, q: '', scope: '', run: EMPTY_RUN }

const FIRST = 4
const vi = (n: number) => n.toLocaleString('vi-VN')
const mb = (n: number) => (n / 1048576).toLocaleString('vi-VN', { maximumFractionDigits: n < 10485760 ? 1 : 0 })

const pageText = (h: TextHit) => {
  const range = (a: number, b: number) => (b > a ? `${a}–${b}` : `${a}`)
  if (h.label !== undefined) return h.label ? `tr. ${h.labelEnd && h.labelEnd !== h.label ? `${h.label}–${h.labelEnd}` : h.label}` : 'trang không đánh số'
  return h.printed ? `tr. ${range(h.printed, h.printedEnd)}` : `trang PDF ${range(h.pdf, h.pdfEnd)}`
}

export default function TextSearch({
  cfg,
  books,
  scope,
  onScope,
  startQuery,
  onStarted,
  driveApiKey,
  googleClientId,
  allTopics,
  excerptActions,
  onOpenBook,
  onRead,
  onScan,
  onSettings,
}: {
  cfg: StoreConfig
  books: Book[]
  scope: string | null
  onScope: (s: string | null) => void
  startQuery: string
  onStarted: () => void
  driveApiKey?: string
  googleClientId?: string
  allTopics: string[]
  excerptActions: ExcerptActions
  onOpenBook: (b: Book) => void
  onRead: (b: Book, holding: number) => void
  /** Mở trang thứ mấy của bản số hóa */
  onScan: (b: Book, nth: number) => void
  onSettings: () => void
}) {
  const fresh = memory.cfg === cfg
  const [q, setQ] = useState(fresh ? memory.q : '')
  const [run, setRun] = useState<Run>(fresh ? { ...memory.run, running: false } : EMPTY_RUN)
  const [entries, setEntries] = useState<Map<string, TextEntry> | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [local, setLocal] = useState<Set<string>>(new Set())
  const [open, setOpen] = useState<Set<string>>(new Set())
  const [quoting, setQuoting] = useState<string | null>(null)
  const [saved, setSaved] = useState<Set<string>>(new Set())
  useEffect(() => {
    memory.cfg = cfg
    memory.q = q
    memory.scope = scope ?? ''
    memory.run = run
  }, [cfg, q, scope, run])

  const loadList = useCallback(async () => {
    setError(null)
    try {
      const all = await listTexts(cfg)
      setLocal(await localShas())
      setEntries(new Map(all.map((e) => [e.fileId, e])))
    } catch (e) {
      setError((e as Error).message)
    }
  }, [cfg])
  useEffect(() => {
    void loadList()
  }, [loadList])

  // Cuốn vừa bóc xong ở hàng chờ thì tìm được ngay.
  const queued = useRun().log.length
  useEffect(() => {
    if (!entries) return
    const more = [...addedTexts()].filter(([id]) => !entries.has(id))
    if (!more.length) return
    setEntries(new Map([...entries, ...more]))
    setLocal((s) => new Set([...s, ...more.map(([, e]) => e.sha)]))
  }, [queued, entries])

  const series = useMemo(() => bookSeries(books), [books])
  /** Mọi tệp đã có chữ, xếp theo bộ rồi theo tập. */
  const targets = useMemo<Target[]>(() => {
    if (!entries) return []
    const order = new Map<string, number>()
    for (const s of [...series].sort((a, b) => b.entries.length - a.entries.length))
      for (const x of [...s.entries].sort(compareSeriesEntries)) if (!order.has(x.book.id)) order.set(x.book.id, order.size)
    return books
      .flatMap((book): Target[] => {
        const scan = entries.get(scanTextId(book.id))
        return [
          ...pdfsOf(book).flatMap(({ holding, at, fileId }) => (entries.has(fileId) ? [{ book, at, holding, entry: entries.get(fileId)! }] : [])),
          ...(scan ? [{ book, at: -1, entry: scan }] : []),
        ]
      })
      .sort((a, b) => (order.get(a.book.id) ?? 1e9) - (order.get(b.book.id) ?? 1e9) || a.book.title.localeCompare(b.book.title, 'vi', { numeric: true }))
  }, [entries, books, series])
  const inScope = useCallback(
    (s: string | null) => {
      if (s?.startsWith('sach:')) return targets.filter((t) => t.book.id === s.slice(5))
      if (s?.startsWith('bo:')) {
        const ids = new Set(series.find((x) => x.key === s.slice(3))?.entries.map((x) => x.book.id))
        return targets.filter((t) => ids.has(t.book.id))
      }
      if (s?.startsWith('loai:')) return targets.filter((t) => t.book.categories?.includes(s.slice(5)))
      return targets
    },
    [targets, series],
  )
  const scoped = useMemo(() => inScope(scope), [inScope, scope])
  const groupsOf = useMemo(() => {
    const have = new Set(targets.map((t) => t.book.id))
    return series
      .map((s) => ({ key: s.key, name: s.name, n: s.entries.filter((x) => have.has(x.book.id)).length }))
      .filter((s) => s.n > 1)
      .sort((a, b) => b.n - a.n)
  }, [series, targets])
  const kinds = useMemo(() => {
    const count = new Map<string, Set<string>>()
    for (const { book } of targets) for (const c of book.categories ?? []) count.set(c, (count.get(c) ?? new Set()).add(book.id))
    return CATEGORY_GROUPS.flatMap((g) => g.items)
      .map((c) => ({ id: c.id, label: c.label, n: count.get(c.id)?.size ?? 0 }))
      .filter((c) => c.n > 1 || scope === `loai:${c.id}`)
      .sort((a, b) => b.n - a.n)
  }, [targets, scope])
  const only = scope?.startsWith('sach:') ? books.find((b) => b.id === scope.slice(5)) : undefined
  const toLoad = scoped.reduce((a, t) => a + (local.has(t.entry.sha) ? 0 : t.entry.size), 0)
  const bookCount = (list: Target[]) => new Set(list.map((t) => t.book.id)).size

  // --- Tìm: mỗi lần tìm có một mã riêng, kết quả của lần cũ bị bỏ ---
  const worker = useRef<Worker | null>(null)
  const waiting = useRef(new Map<number, (r: Reply) => void>())
  const seq = useRef(0)
  const current = useRef<AbortController | null>(null)
  useEffect(
    () => () => {
      current.current?.abort()
      worker.current?.terminate()
      worker.current = null
    },
    [],
  )
  const ask = (m: Omit<Ask, 'n'>) =>
    new Promise<Reply>((resolve) => {
      if (!worker.current) {
        worker.current = new Worker(new URL('../search/textWorker.ts', import.meta.url), { type: 'module' })
        worker.current.onmessage = (e: MessageEvent<Reply>) => {
          waiting.current.get(e.data.n)?.(e.data)
          waiting.current.delete(e.data.n)
        }
        worker.current.onerror = () => {
          for (const [n, f] of waiting.current) f({ n, error: 'Trình duyệt không chạy được phần tìm kiếm.' })
          waiting.current.clear()
        }
      }
      const n = ++seq.current
      waiting.current.set(n, resolve)
      worker.current.postMessage({ ...m, n } satisfies Ask)
    })

  const search = async (text: string, approx = false, list = scoped) => {
    current.current?.abort()
    const ctl = new AbortController()
    current.current = ctl
    setOpen(new Set())
    setQuoting(null)
    setSaved(new Set())
    const state: Run = { q: text, approx, done: 0, total: list.length, groups: [], failed: [], running: true }
    setRun(state)
    const found: (Group | null)[] = []
    let done = 0
    let next = 0
    const failed: string[] = []
    const show = (running: boolean) => !ctl.signal.aborted && setRun({ ...state, done, failed: [...failed], groups: found.filter((g): g is Group => !!g), running })
    const one = async () => {
      while (next < list.length && !ctl.signal.aborted) {
        const i = next++
        const { book, at, entry } = list[i]
        try {
          const m = { key: entry.sha, q: text, approx }
          let r = await ask({ ...m, gz: null })
          if ('need' in r) {
            const gz = await loadText(cfg, entry, ctl.signal)
            if (ctl.signal.aborted) return
            r = await ask({ ...m, gz })
          }
          if ('error' in r) throw new Error(r.error)
          if ('result' in r && r.result.total) found[i] = { book, at, entry, fileId: entry.fileId, ...r.result }
        } catch (e) {
          if (ctl.signal.aborted) return
          failed.push(`${book.title}: ${e instanceof TypeError ? 'mất kết nối mạng' : (e as Error).message}`)
        }
        done++
        show(true)
      }
    }
    await Promise.all(Array.from({ length: 4 }, one))
    show(false)
    if (!ctl.signal.aborted) setLocal(await localShas())
  }
  // Mở từ trang Học Phật với sẵn một thuật ngữ: tìm luôn khi có danh sách.
  useEffect(() => {
    if (!startQuery || !scoped.length) return
    onStarted()
    setQ(startQuery)
    if (compileQuery(startQuery)) void search(startQuery)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scoped, startQuery])
  const stop = () => {
    current.current?.abort()
    setRun((r) => ({ ...r, running: false }))
  }
  const changeScope = (s: string | null) => {
    onScope(s)
    if (run.q) void search(run.q, run.approx, inScope(s))
  }

  const usable = !!compileQuery(q)
  const words = queryWords(run.q).length
  const hits = run.groups.reduce((a, g) => a + g.total, 0)
  const groups = run.approx ? [...run.groups].sort((a, b) => (b.hits[0]?.score ?? 0) - (a.hits[0]?.score ?? 0)).slice(0, 20) : run.groups

  const goTo = (g: Group, h: TextHit) => {
    if (g.at < 0) return onScan(g.book, h.pdf)
    openAtPage(g.fileId, h.pdf)
    onRead(g.book, g.at)
  }

  const row = (g: Group, h: TextHit, i: number) => {
    const id = `${g.fileId}-${i}`
    const p = hitPage(h)
    return (
      <li key={id} className="text-hit">
        <div className="text-hit-page">
          <button type="button" className="linkish" onClick={() => goTo(g, h)}>
            {pageText(h)}
          </button>
          {g.at < 0 && <span className="tag olive">Sách giấy số hóa</span>}
          {g.at >= 0 && h.printed > 0 && <span className="muted small"> · trang PDF {h.pdf}</span>}
          {h.score !== undefined && <span className="tag olive">Giống khoảng {Math.round(h.score * 100)}%</span>}
        </div>
        <p className="text-snippet">
          …{h.before}
          <mark>{h.match}</mark>
          {h.after}…
        </p>
        <div className="quote-actions">
          <button type="button" className="icon-btn txt" onClick={() => goTo(g, h)}>
            Mở trang này
          </button>
          <CopyBtn text={quoteLine(g.book, { text: h.quote, page: p.page, pageSource: p.source })} label="Chép câu kèm nguồn" />
          <button type="button" className="icon-btn txt" disabled={saved.has(id)} onClick={() => setQuoting(quoting === id ? null : id)}>
            {saved.has(id) ? 'Đã lưu trích dẫn ✓' : 'Lưu trích dẫn'}
          </button>
        </div>
        {quoting === id && (
          <QuoteForm
            book={g.book}
            prefill={{ text: h.quote, page: p.page, pageSource: p.source, ...(g.at >= 0 ? { source: { fileId: g.fileId, pdf: h.pdf } } : {}) }}
            allTopics={allTopics}
            onCancel={() => setQuoting(null)}
            onSave={async (ex) => {
              await excerptActions.onSave(ex)
              setSaved((s) => new Set(s).add(id))
              setQuoting(null)
            }}
          />
        )}
      </li>
    )
  }

  return (
    <section className="card text-page">
      <h2>Tìm trong nội dung sách</h2>
      <p className="muted">Gõ một cụm từ hoặc dán cả câu trích để tìm đúng cuốn, đúng trang. Gõ có dấu thì tìm đúng dấu; gõ không dấu thì tìm rộng hơn.</p>
      <form
        className="text-form"
        onSubmit={(e) => {
          e.preventDefault()
          if (usable && scoped.length) void search(q.trim())
        }}
      >
        <input className="search" type="search" enterKeyHint="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ví dụ: lao động bị tha hóa" aria-label="Cụm từ cần tìm" />
        <div className="text-form-row">
          <label className="text-scope">
            <span>Tìm trong</span>
            <select value={scope ?? ''} onChange={(e) => changeScope(e.target.value || null)}>
              <option value="">Mọi cuốn đã có chữ ({vi(bookCount(targets))})</option>
              <optgroup label="Chủ đề">
                {kinds.map((c) => (
                  <option key={c.id} value={`loai:${c.id}`}>
                    {c.label} ({c.n})
                  </option>
                ))}
              </optgroup>
              <optgroup label="Bộ sách">
                {groupsOf.map((s) => (
                  <option key={s.key} value={`bo:${s.key}`}>
                    {s.name} ({s.n})
                  </option>
                ))}
              </optgroup>
              {only && <option value={`sach:${only.id}`}>Chỉ cuốn: {only.title}</option>}
            </select>
          </label>
          {run.running ? (
            <button type="button" className="secondary" onClick={stop}>
              Dừng
            </button>
          ) : (
            <button type="submit" disabled={!usable || !scoped.length}>
              Tìm
            </button>
          )}
        </div>
      </form>
      {error && (
        <p className="error" role="alert">
          {error}{' '}
          <button type="button" className="link" onClick={() => void loadList()}>
            Thử lại
          </button>
        </p>
      )}
      {!entries && !error && <p className="muted">Đang xem kho chữ trong sách…</p>}
      {entries && toLoad > 1048576 && !run.running && <p className="muted small">Lần đầu tìm trong phạm vi này cần tải khoảng {mb(toLoad)} MB. Các lần sau nhanh hơn nếu bạn đăng nhập với “Ghi nhớ trên thiết bị này”.</p>}
      {entries && only && !scoped.length && <p className="muted">Cuốn này chưa có trong kho chữ. Thêm ở phần bên dưới rồi tìm.</p>}

      {run.q && (
        <div className="text-results" aria-live="polite">
          {run.running && <progress max={run.total || 1} value={run.done} aria-label="Tiến độ tìm" />}
          <p className="text-summary">
            {run.running ? `Đang tìm, đã xem ${run.done}/${run.total} tệp. ` : run.done < run.total ? `Đã dừng ở ${run.done}/${run.total} tệp. ` : ''}
            {hits ? (
              run.approx ? (
                <>Các đoạn gần giống nhất với câu đã dán:</>
              ) : (
                <>
                  <b>{vi(hits)}</b> chỗ có “{run.q}” trong <b>{vi(groups.length)}</b> cuốn.
                </>
              )
            ) : (
              !run.running && (run.approx ? 'Không có đoạn nào đủ giống.' : `Không thấy “${run.q}”.`)
            )}
          </p>
          {!run.running && !run.approx && !hits && (
            <p className="muted">
              {words >= APPROX_MIN_WORDS ? (
                <>
                  Câu trích có thể lệch vài chữ so với bản in.{' '}
                  <button type="button" className="secondary small-btn" onClick={() => void search(run.q, true)}>
                    Tìm đoạn gần giống
                  </button>
                </>
              ) : (
                'Thử gõ ngắn hơn, bỏ dấu, hoặc tìm trong mọi cuốn.'
              )}
            </p>
          )}
          {run.failed.length > 0 && (
            <details className="error">
              <summary>{run.failed.length} tệp không đọc được, nên kết quả có thể thiếu</summary>
              <ul>
                {run.failed.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </details>
          )}
          {groups.map((g) => {
            const all = open.has(g.fileId)
            return (
              <section key={g.fileId} className="text-group">
                <h3>
                  <button type="button" className="linkish" onClick={() => onOpenBook(g.book)}>
                    {g.book.title}
                  </button>{' '}
                  {!run.approx && <span className="muted small">{vi(g.total)} chỗ</span>}
                </h3>
                <p className="muted small">{[(g.book.authors ?? g.book.editors ?? []).map(nameToString).join(', '), g.book.publisher, g.book.year].filter(Boolean).join(' · ')}</p>
                <ul className="text-hits">{(all ? g.hits : g.hits.slice(0, FIRST)).map((h, i) => row(g, h, i))}</ul>
                {!all && g.hits.length > FIRST && (
                  <button type="button" className="link" onClick={() => setOpen((s) => new Set(s).add(g.fileId))}>
                    Xem thêm {vi(g.hits.length - FIRST)} chỗ
                  </button>
                )}
                {all && g.total > g.hits.length && <p className="muted small">Chỉ hiện {vi(g.hits.length)} chỗ đầu. Gõ cụm từ dài hơn để thu hẹp.</p>}
              </section>
            )
          })}
          {hits > 0 && <p className="muted small">Số trang lấy theo tệp PDF, có thể khác ấn bản giấy bạn có. Hãy mở trang để đối chiếu trước khi trích dẫn.</p>}
        </div>
      )}

      {entries && !only && driveApiKey && <TextQueue cfg={cfg} books={books} entries={entries} driveApiKey={driveApiKey} googleClientId={googleClientId} />}
      {entries && (
        <AddTexts
          key={only?.id ?? 'all'}
          cfg={cfg}
          books={books}
          only={only}
          entries={entries}
          driveApiKey={driveApiKey}
          googleClientId={googleClientId}
          onSettings={onSettings}
          onAdded={(e) => {
            setEntries((m) => new Map(m).set(e.fileId, e))
            setLocal((s) => new Set(s).add(e.sha))
          }}
        />
      )}
    </section>
  )
}

/** Bóc chữ thêm cho các sách PDF khác, ngay trong trình duyệt. */
function AddTexts({
  cfg,
  books,
  only,
  entries,
  driveApiKey,
  googleClientId,
  onSettings,
  onAdded,
}: {
  cfg: StoreConfig
  books: Book[]
  only?: Book
  entries: Map<string, TextEntry>
  driveApiKey?: string
  googleClientId?: string
  onSettings: () => void
  onAdded: (e: TextEntry) => void
}) {
  const signedIn = useGoogle() !== null
  const [filter, setFilter] = useState('')
  const [state, setState] = useState<{ i: number; n: number; title: string; page: number; pages: number } | null>(null)
  const [log, setLog] = useState<{ id: string; title: string; error?: string }[]>([])
  const stopped = useRef(false)
  useEffect(
    () => () => {
      stopped.current = true
    },
    [],
  )
  const left = useMemo(() => books.filter((b) => pdfsOf(b).length && !pdfsOf(b).some((x) => entries.has(x.fileId))), [books, entries])
  const failed = new Set(log.filter((x) => x.error).map((x) => x.id))
  const f = foldVi(filter.trim())
  const shown = only
    ? left.filter((b) => b.id === only.id)
    : f
      ? left.filter((b) => f.split(/\s+/).every((w) => foldVi([b.title, b.series, ...(b.authors ?? []).map(nameToString)].filter(Boolean).join(' ')).includes(w)))
      : []
  const ready = shown.filter((b) => !failed.has(b.id))

  const start = async (list: Book[]) => {
    if (!driveApiKey) return
    stopped.current = false
    // Bộ đọc PDF khá nặng, chỉ tải khi cần bóc chữ.
    const { readPdfText } = await import('../data/indexPdf')
    const jobs = list.flatMap((b) => pdfsOf(b).slice(0, 1).map((x) => ({ b, ...x })))
    for (const [i, { b, holding, fileId }] of jobs.entries()) {
      if (stopped.current) break
      const at = { i: i + 1, n: jobs.length, title: b.title }
      setState({ ...at, page: 0, pages: 0 })
      try {
        const text = await readPdfText(
          { fileId, resourceKey: holding.resourceKey },
          driveApiKey,
          (page, pages) => (page % 5 === 0 || page === pages) && setState({ ...at, page, pages }),
          () => stopped.current,
        )
        onAdded(await saveText(cfg, fileId, text, b.title))
        setLog((l) => [...l.filter((x) => x.id !== b.id), { id: b.id, title: b.title }])
      } catch (e) {
        if ((e as Error).name === 'AbortError') break
        setLog((l) => [...l.filter((x) => x.id !== b.id), { id: b.id, title: b.title, error: (e as Error).message }])
        // Google đang chặn: đi tiếp chỉ làm bị chặn lâu hơn.
        if ((e as Error).name === 'DriveBlocked') break
      }
    }
    setState(null)
  }
  if (only && !left.some((b) => b.id === only.id) && !log.length) return null

  return (
    <details className="text-add" open={!!only || !!state || undefined}>
      <summary>{only ? 'Thêm sách vào kho chữ' : 'Tự chọn sách để thêm vào kho chữ'}</summary>
      <p className="muted small">
        Dành cho sách PDF có lớp chữ. Sách chỉ có ảnh quét thì chưa tìm được. Mỗi cuốn mất từ vài chục giây tới vài phút; hãy giữ trang này mở. Làm một lần là dùng được trên mọi máy.
      </p>
      {!driveApiKey ? (
        <p>
          Cần khóa Google Drive API để đọc tệp.{' '}
          <button type="button" className="link" onClick={onSettings}>
            Mở Cài đặt
          </button>
        </p>
      ) : state ? (
        <div className="text-progress" role="status">
          <p>
            Cuốn {state.i}/{state.n}: <b>{state.title}</b>
            {state.pages ? `, trang ${vi(state.page)}/${vi(state.pages)}` : ', đang mở tệp…'}
          </p>
          <progress max={state.pages || 1} value={state.page} aria-label="Tiến độ bóc chữ" />
          <button type="button" className="secondary small-btn" onClick={() => (stopped.current = true)}>
            Dừng lại
          </button>
        </div>
      ) : (
        <>
          {googleClientId && !signedIn && (
            <p className="small">
              Thêm nhiều cuốn một lúc dễ bị Google chặn. <GoogleSignIn clientId={googleClientId} className="link" label="Đăng nhập Google" /> để tải bằng tài khoản của bạn.
            </p>
          )}
          {!only && (
            <input type="search" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={`Tìm trong ${vi(left.length)} cuốn PDF chưa thêm: nhan đề, bộ sách, tác giả…`} aria-label="Lọc sách chưa thêm" />
          )}
          {f && !shown.length && <p className="muted">Không có cuốn nào khớp.</p>}
          {ready.length > 1 && (
            <button type="button" className="secondary small-btn" onClick={() => void start(ready.slice(0, 60))}>
              Thêm {Math.min(60, ready.length)} cuốn{ready.length > 60 ? ' đầu' : ' này'}
            </button>
          )}
          <ul className="text-add-list">
            {shown.slice(0, 30).map((b) => (
              <li key={b.id}>
                <span>
                  {b.title}
                  {b.year ? ` (${b.year})` : ''}
                </span>
                <button type="button" className="icon-btn txt" onClick={() => void start([b])}>
                  {failed.has(b.id) ? 'Thử lại' : 'Thêm'}
                </button>
              </li>
            ))}
          </ul>
          {shown.length > 30 && <p className="muted small">Còn {vi(shown.length - 30)} cuốn nữa, gõ thêm để thu hẹp.</p>}
        </>
      )}
      {log.length > 0 && (
        <ul className="text-log">
          {log.map((x) => (
            <li key={x.id} className={x.error ? 'error' : ''}>
              {x.title}: {x.error ?? 'đã thêm ✓'}
            </li>
          ))}
        </ul>
      )}
    </details>
  )
}

/** Mở trang này với một cụm từ đã gõ ở nơi khác. */
export const prepareTextSearch = (cfg: StoreConfig, q: string) => {
  if (memory.cfg === cfg && memory.q === q) return
  memory.cfg = cfg
  memory.q = q
  memory.run = EMPTY_RUN
}
