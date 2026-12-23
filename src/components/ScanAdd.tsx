import { useEffect, useRef, useState } from 'react'
import type { StoreConfig } from '../data/githubStore'
import { inOrder, kindLabel, labelPlace, nextLabel, photoId, photoRepoProblem, saveScan, SCAN_KINDS, shrinkPhoto, type ScanKind, type ScanPage } from '../data/scan'
import type { Book } from '../types/book'

type Item = {
  id: string
  file: File
  url: string
  kind: ScanKind
  label: string
  after: string
  text?: string
  head?: string
  state: 'waiting' | 'reading' | 'read' | 'failed'
  /** Số trang do máy đoán, người dùng chưa sửa */
  guessed?: boolean
}
const OCR_KEY = 'pochacco-library:scan-ocr'
const BATCH = 8

/** Điền các số trang còn trống theo thứ tự ảnh: nối tiếp số đứng trước, hoặc đếm lùi từ số đứng sau. */
export const fillLabels = <T extends { kind: ScanKind; label: string; after: string }>(items: T[]): T[] => {
  const out = items.map((x) => ({ ...x }))
  const open = (x: T) => x.kind === 'page' && !x.label.trim() && !x.after.trim()
  for (let i = 1; i < out.length; i++) if (open(out[i]) && out[i - 1].kind === 'page') out[i].label = nextLabel(out[i - 1].label)
  for (let i = out.length - 2; i >= 0; i--) if (open(out[i]) && out[i + 1].kind === 'page') out[i].label = nextLabel(out[i + 1].label, -1)
  return out
}

/** Thêm ảnh chụp các trang: chọn ảnh, máy đọc nháp và đoán số trang, người dùng sửa lại rồi lưu. */
export default function ScanAdd({ cfg, book, pages, onSaved, onClose, onDirty }: {
  cfg: StoreConfig
  book: Book
  pages: ScanPage[]
  onSaved: (pages: ScanPage[]) => void
  /** saved: đã lưu xong mọi ảnh (khác với hủy) */
  onClose: (saved: boolean) => void
  onDirty: (dirty: boolean) => void
}) {
  const [items, setItems] = useState<Item[]>([])
  const [ocr, setOcr] = useState(() => localStorage.getItem(OCR_KEY) !== '0')
  const [msg, setMsg] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [blocked, setBlocked] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    void photoRepoProblem(cfg).then((p) => live && setBlocked(p))
    return () => {
      live = false
    }
  }, [cfg])
  const [saving, setSaving] = useState<{ done: number; total: number } | null>(null)
  const list = useRef(items)
  list.current = items
  const ocrOn = useRef(ocr)
  ocrOn.current = ocr
  const running = useRef(false)
  const alive = useRef(true)
  const patch = (id: string, p: Partial<Item>) => setItems((xs) => xs.map((x) => (x.id === id ? { ...x, ...p } : x)))

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      for (const x of list.current) URL.revokeObjectURL(x.url)
      void import('../data/scanOcr').then((m) => m.stopOcr())
    }
  }, [])
  useEffect(() => {
    onDirty(items.length > 0)
    return () => onDirty(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.length > 0])

  /** Đọc lần lượt từng ảnh đang chờ. */
  useEffect(() => {
    const next = items.find((x) => x.state === 'waiting')
    if (!ocr || !next || running.current || saving) return
    running.current = true
    patch(next.id, { state: 'reading' })
    void import('../data/scanOcr')
      .then((m) => m.readPhoto(next.file, book.title))
      .then((r) => {
        const now = list.current.find((x) => x.id === next.id)
        const free = !!r.label && now?.kind === 'page' && !now.label && !now.after
        patch(next.id, { state: 'read', text: r.text, head: r.head, ...(free ? { label: r.label, guessed: true } : {}) })
      })
      .catch(() => patch(next.id, { state: 'failed' }))
      .finally(() => {
        running.current = false
        if (alive.current) setItems((xs) => [...xs]) // gọi ảnh kế tiếp
      })
  }, [items, ocr, saving, book.title])

  const add = async (files: File[]) => {
    if (!files.length) return
    setError(null)
    const have = new Set([...pages.filter((p) => !p.gone).map((p) => p.id), ...list.current.map((x) => x.id)])
    const fresh: Item[] = []
    let same = 0
    for (const file of files) {
      const id = await photoId(file)
      if (have.has(id)) {
        same++
        continue
      }
      have.add(id)
      fresh.push({ id, file, url: URL.createObjectURL(file), kind: 'page', label: '', after: '', state: 'waiting' })
    }
    setItems((xs) => [...xs, ...fresh])
    setMsg(same ? `Bỏ qua ${same} ảnh đã có.` : '')
  }

  const bad = items.filter((x) => x.kind === 'page' && ((x.label.trim() && !labelPlace(x.label)) || (!x.label.trim() && x.after.trim() && !labelPlace(x.after))))
  const blank = items.filter((x) => x.kind === 'page' && !x.label.trim() && !x.after.trim())
  const waiting = ocr ? items.filter((x) => x.state === 'waiting' || x.state === 'reading').length : 0
  const taken = new Set(inOrder(pages).flatMap((p) => (p.kind === 'page' && p.label ? [p.label.toLowerCase()] : [])))

  const save = async () => {
    const todo = [...items]
    const seq = Math.max(0, ...pages.map((p) => p.seq ?? 0)) + 1
    setError(null)
    setSaving({ done: 0, total: todo.length })
    let done = 0
    try {
      while (done < todo.length) {
        const part = todo.slice(done, done + BATCH)
        const photos = new Map<string, Blob>()
        for (const x of part) photos.set(`${x.id}.jpg`, await shrinkPhoto(x.file))
        const at = new Date().toISOString()
        const made = part.map((x, i): ScanPage => ({
          id: x.id,
          img: `${x.id}.jpg`,
          kind: x.kind,
          ...(x.kind === 'page' && x.label.trim() ? { label: x.label.trim().toLowerCase() } : {}),
          ...(x.kind === 'page' && !x.label.trim() && x.after.trim() ? { after: x.after.trim().toLowerCase() } : {}),
          seq: seq + done + i,
          ...(x.head ? { head: x.head } : {}),
          ...(x.text !== undefined ? { text: x.text, by: 'ocr' as const } : {}),
          at,
        }))
        const all = await saveScan(cfg, book.id, made, photos, `Số hóa: ${book.title}, thêm ${part.length} ảnh`)
        done += part.length
        const kept = new Set(made.map((p) => p.id))
        for (const x of part) URL.revokeObjectURL(x.url)
        setItems((xs) => xs.filter((x) => !kept.has(x.id)))
        setSaving({ done, total: todo.length })
        onSaved(all)
      }
      onDirty(false)
      onClose(true)
    } catch (e) {
      setError(`${(e as Error).message} Đã lưu ${done}/${todo.length} ảnh; các ảnh còn lại vẫn ở đây.`)
    } finally {
      if (alive.current) setSaving(null)
    }
  }

  return (
    <section className="scan-add">
      <h3>Thêm ảnh trang sách</h3>
      <p className="muted small">Mỗi ảnh chụp một trang, đủ sáng, thấy rõ số trang. Không cần chụp đủ hay đúng thứ tự: trang sẽ tự về đúng chỗ theo số.</p>
      {blocked && <p className="error" role="alert">{blocked}</p>}
      <div className="scan-add-top">
        <label className="button file">
          Chọn hoặc chụp ảnh
          <input type="file" accept="image/*" multiple hidden disabled={!!saving} onChange={(e) => { void add([...(e.target.files ?? [])]); e.target.value = '' }} />
        </label>
        <label className="check small">
          <input type="checkbox" checked={ocr} onChange={(e) => { setOcr(e.target.checked); localStorage.setItem(OCR_KEY, e.target.checked ? '1' : '0') }} />
          Máy đọc nháp chữ và đoán số trang
        </label>
      </div>
      {msg && <p className="muted small" role="status">{msg}</p>}
      {items.length > 0 && (
        <>
          {waiting > 0 && <p className="small" role="status">Đang đọc chữ, còn {waiting} ảnh. Bạn cứ sửa số trang trong lúc chờ.</p>}
          <ul className="scan-items">
            {items.map((x) => {
              const dup = x.kind === 'page' && !!x.label && (taken.has(x.label.trim().toLowerCase()) || items.some((y) => y !== x && y.kind === 'page' && y.label.trim().toLowerCase() === x.label.trim().toLowerCase()))
              return (
                <li key={x.id}>
                  <a href={x.url} target="_blank" rel="noreferrer" title="Mở ảnh lớn để xem số trang"><img src={x.url} alt={`Mở ảnh lớn ${x.file.name}`} loading="lazy" /></a>
                  <div>
                    <div className="scan-item-row">
                      <select aria-label="Vị trí" value={x.kind} onChange={(e) => patch(x.id, { kind: e.target.value as ScanKind })}>
                        {SCAN_KINDS.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}
                      </select>
                      {x.kind === 'page' && (
                        <label className="small">
                          Trang
                          <input value={x.label} placeholder="53, iv" onChange={(e) => patch(x.id, { label: e.target.value, guessed: false })} />
                        </label>
                      )}
                      {x.kind === 'page' && !x.label.trim() && (
                        <label className="small">
                          hoặc sau trang
                          <input value={x.after} onChange={(e) => patch(x.id, { after: e.target.value })} />
                        </label>
                      )}
                      <button type="button" className="link" disabled={!!saving} onClick={() => { URL.revokeObjectURL(x.url); setItems((xs) => xs.filter((y) => y.id !== x.id)) }}>Bỏ</button>
                    </div>
                    <p className="muted small">
                      {x.guessed && <b className="scan-guess">Số trang do máy đoán, bấm ảnh để kiểm. </b>}
                      {dup && <b className="error">Trùng số trang. </b>}
                      {x.state === 'reading' ? 'Đang đọc chữ…' : x.state === 'failed' ? 'Máy không đọc được ảnh này, vẫn lưu ảnh.' : x.text ? `${x.text.slice(0, 110)}…` : x.state === 'read' ? 'Không thấy chữ rõ trên ảnh.' : ''}
                    </p>
                  </div>
                </li>
              )
            })}
          </ul>
          {bad.length > 0 && <p className="error">{bad.length} ảnh có số trang không hợp lệ. Ghi số thường (53) hoặc số La Mã (iv).</p>}
          {blank.length > 0 && (
            <p className="small">
              {blank.length} ảnh chưa có số trang, sẽ xếp tạm cuối phần “{kindLabel('page')}”.{' '}
              <button type="button" className="link" onClick={() => setItems(fillLabels(items))}>Điền số nối tiếp theo thứ tự ảnh</button>
            </p>
          )}
        </>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      {saving && <progress max={saving.total} value={saving.done} aria-label="Tiến độ lưu ảnh" />}
      <div className="actions">
        <button type="button" className="secondary" disabled={!!saving} onClick={() => onClose(false)}>{items.length ? 'Hủy' : 'Đóng'}</button>
        <button type="button" disabled={!items.length || !!saving || !!blocked || bad.length > 0} onClick={() => void save()}>
          {saving ? `Đang lưu ${saving.done}/${saving.total}…` : waiting ? `Lưu ${items.length} ảnh, không chờ đọc hết` : `Lưu ${items.length} ảnh`}
        </button>
      </div>
    </section>
  )
}
