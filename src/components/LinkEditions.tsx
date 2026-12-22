import { useEffect, useMemo, useRef, useState } from 'react'
import { saveBatch, type StoreConfig } from '../data/githubStore'
import { linkEditions } from '../data/linkEditions'
import { otherEditions } from '../search/editions'
import type { LibraryIndex } from '../search/searchIndex'
import { nameToString, type Book } from '../types/book'
import Cover from './Cover'

/** Hộp thoại nối cuốn đang xem với một ấn bản, bản dịch khác của cùng tác phẩm ("Các bản khác của cuốn này"). */
export default function LinkEditions({
  cfg,
  book,
  books,
  index,
  onClose,
  onSaved,
}: {
  cfg: StoreConfig
  book: Book
  books: Book[]
  index: LibraryIndex
  onClose: () => void
  onSaved: (updated: Book[]) => void
}) {
  const [q, setQ] = useState(book.originalTitle ?? book.title)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  useEffect(() => inputRef.current?.select(), [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [busy, onClose])

  const linked = useMemo(() => new Set([book.id, ...otherEditions(book, books).map((b) => b.id)]), [book, books])
  const found = useMemo(() => {
    const byId = new Map(books.map((b) => [b.id, b]))
    return index
      .search(q)
      .map((h) => byId.get(h.id))
      .filter((b): b is Book => !!b && !linked.has(b.id))
      .slice(0, 12)
  }, [q, index, books, linked])

  const link = async (other: Book) => {
    setError(null)
    const r = linkEditions(book, other, books)
    if ('error' in r) return setError(r.error)
    setBusy(other.id)
    try {
      onSaved(await saveBatch(cfg, [], r.updated, `Nối ấn bản: ${book.title} ↔ ${other.title}`))
    } catch (e) {
      setError((e as Error).message)
      setBusy(null)
    }
  }

  return (
    <div className="dialog-backdrop" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div className="dialog wide link-editions" role="dialog" aria-modal="true" aria-labelledby="link-title">
        <h3 id="link-title">Nối với ấn bản khác</h3>
        <p className="muted small">
          Tìm một ấn bản hoặc bản dịch khác của cùng tác phẩm. Sau khi nối, hai cuốn hiện trong mục “Các bản khác của cuốn này” của nhau.
        </p>
        <input ref={inputRef} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nhan đề, tác giả, ISBN..." aria-label="Tìm sách để nối" />
        {error && <p className="error">{error}</p>}
        <ul className="link-list">
          {found.map((b) => (
            <li key={b.id}>
              <Cover book={b} cfg={cfg} />
              <div className="related-body">
                <span className="related-title">{b.title}</span>
                <span className="related-by">
                  {[(b.authors ?? []).map(nameToString).join(', '), b.translators?.length ? `${b.translators.map(nameToString).join(', ')} dịch` : '', b.publisher, b.year].filter(Boolean).join(' · ')}
                </span>
              </div>
              <button type="button" className="small-btn" disabled={!!busy} onClick={() => void link(b)}>
                {busy === b.id ? 'Đang nối…' : 'Nối'}
              </button>
            </li>
          ))}
          {!found.length && <li className="muted">{q.trim() ? 'Không có cuốn nào khớp.' : 'Gõ để tìm.'}</li>}
        </ul>
        <div className="dialog-actions">
          <button type="button" className="secondary" onClick={onClose} disabled={!!busy}>
            Đóng
          </button>
        </div>
      </div>
    </div>
  )
}
