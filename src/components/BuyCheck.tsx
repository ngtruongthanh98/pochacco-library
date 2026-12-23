import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { isRemembered, savedCatalog, type StoreConfig } from '../data/githubStore'
import { lookupIsbn } from '../data/lookup'
import { findAllByIsbn, findByIsbn, haveOf, maybeSame, printsWithoutIsbn, shelfOf, type Have } from '../search/buyCheck'
import { otherEditions } from '../search/editions'
import { parseIsbn } from '../search/isbn'
import { buildIndex, type LibraryIndex } from '../search/searchIndex'
import { nameToString, type Book } from '../types/book'
import Cover from './Cover'
import Scanner from './Scanner'

const LATER_KEY = 'pochacco-library:buy-later'
type Later = { isbn?: string; title: string; at: string; draft?: Partial<Book> }
const loadLater = (): Later[] => {
  try {
    const x = JSON.parse(localStorage.getItem(LATER_KEY) ?? '[]') as Later[]
    return Array.isArray(x) ? x.filter((y) => typeof y?.title === 'string') : []
  } catch {
    return []
  }
}

type Found =
  | { kind: 'looking'; isbn: string }
  | { kind: 'have'; isbn: string; books: Book[] }
  | { kind: 'new'; isbn: string; draft?: Partial<Book>; similar: Book[] }

const HAVE: Record<Have, { label: string; cls: string }> = {
  print: { label: 'Đã có bản giấy', cls: 'h-print' },
  ebook: { label: 'Mới có bản điện tử', cls: 'h-ebook' },
  wish: { label: 'Trong danh sách muốn mua', cls: 'h-wish' },
  lost: { label: 'Đã thất lạc', cls: 'h-lost' },
}

const fmtWhen = (iso: string) => new Date(iso).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })
const isbnPretty = (s: string) => `${s.slice(0, 3)}-${s.slice(3)}`

/**
 * Đứng ở hiệu sách: gõ tên hoặc quét mã là biết đã có chưa. Danh mục lấy từ bộ nhớ máy nên không phải chờ mạng;
 * mạng chỉ cần khi tra nhan đề của một mã lạ.
 */
export default function BuyCheck({ cfg, books: loaded, index: loadedIndex, offline, onOpen, onPrefill, onCancel }: {
  cfg: StoreConfig
  /** Danh mục vừa tải; còn rỗng khi mạng chưa trả lời */
  books: Book[]
  index: LibraryIndex
  offline: boolean
  onOpen: (b: Book) => void
  onPrefill: (draft: Partial<Book>) => void
  onCancel: () => void
}) {
  const [saved, setSaved] = useState<{ books: Book[]; at: string | null } | null>(null)
  const [online, setOnline] = useState(() => navigator.onLine)
  const books = loaded.length ? loaded : (saved?.books ?? loaded)
  const index = useMemo(() => (books === loaded ? loadedIndex : buildIndex(books)), [books, loaded, loadedIndex])
  const byId = useMemo(() => new Map(books.map((b) => [b.id, b])), [books])
  const [q, setQ] = useState('')
  const dq = useDeferredValue(q)
  const [camera, setCamera] = useState(false)
  const [found, setFound] = useState<Found | null>(null)
  const [later, setLaterState] = useState(loadLater)
  const [msg, setMsg] = useState('')
  const result = useRef<HTMLDivElement>(null)

  useEffect(() => {
    void savedCatalog(cfg).then(setSaved)
    // Xin trình duyệt đừng tự dọn bản lưu khi máy thiếu chỗ; không cho thì thôi.
    void navigator.storage?.persist?.().catch(() => false)
    const net = () => setOnline(navigator.onLine)
    window.addEventListener('online', net)
    window.addEventListener('offline', net)
    return () => {
      window.removeEventListener('online', net)
      window.removeEventListener('offline', net)
    }
  }, [cfg])

  const setLater = (xs: Later[]) => {
    setLaterState(xs)
    try {
      localStorage.setItem(LATER_KEY, JSON.stringify(xs))
    } catch {
      setMsg('Trình duyệt không cho lưu; hãy chụp màn hình lại.')
    }
  }
  // Cuốn nào nay đã vào thư viện thì tự rút khỏi danh sách ghi tạm.
  const waiting = later.filter((x) => !x.isbn || !findByIsbn(books, x.isbn))

  const latest = useRef('')
  const check = async (isbn: string) => {
    latest.current = isbn
    setMsg('')
    setCamera(false)
    const have = findAllByIsbn(books, isbn)
    if (have.length) return setFound({ kind: 'have', isbn, books: have })
    setFound({ kind: 'looking', isbn })
    const draft = navigator.onLine ? (await lookupIsbn(isbn).catch(() => null))?.draft : undefined
    if (latest.current !== isbn) return
    setFound({ kind: 'new', isbn, draft: draft?.title ? draft : undefined, similar: draft?.title ? maybeSame(books, [draft.title, draft.subtitle].filter(Boolean).join(': ')).concat(maybeSame(books, draft.title)).filter((b, i, xs) => xs.indexOf(b) === i) : [] })
  }
  useEffect(() => {
    if (found) result.current?.scrollIntoView({ block: 'nearest' })
  }, [found])

  const typed = parseIsbn(dq)
  const hits = useMemo(
    () => (dq.trim().length < 2 ? [] : index.search(dq).slice(0, 12).map((h) => byId.get(h.id)).filter((b): b is Book => !!b)),
    [dq, index, byId],
  )
  const noIsbn = useMemo(() => printsWithoutIsbn(books), [books])

  const row = (b: Book) => {
    const have = HAVE[haveOf(b)]
    const shelf = shelfOf(b)
    return (
      <li key={b.id}>
        <button type="button" className="buy-row" disabled={!loaded.length} onClick={() => onOpen(b)}>
          <Cover book={b} cfg={cfg} />
          <span className="buy-text">
            <span className={`buy-have ${have.cls}`}>
              {have.label}
              {shelf ? ` · kệ ${shelf}` : ''}
              {b.status === 'lent' ? ' · đang cho mượn' : ''}
            </span>
            <span className="title">{b.title}</span>
            {b.subtitle && <span className="small">{b.subtitle}</span>}
            <span className="muted small">
              {[(b.authors ?? []).map(nameToString).join(', '), b.publisher, b.year, b.edition && `in lần ${b.edition}`, b.volume && `tập ${b.volume}`].filter(Boolean).join(' · ')}
            </span>
          </span>
        </button>
      </li>
    )
  }

  const noteLater = (x: Omit<Later, 'at'>) => {
    setLater([{ ...x, at: new Date().toISOString() }, ...later.filter((y) => (x.isbn ? y.isbn !== x.isbn : y.title !== x.title))])
    setMsg(`Đã ghi tạm “${x.title}”.`)
  }
  /** Các nút cho một cuốn chưa có. Mất mạng thì chỉ ghi tạm được trên máy. */
  const addActions = (draft: Partial<Book>) => (
    <div className="actions buy-acts">
      {online && !offline && loaded.length > 0 && (
        <>
          <button type="button" className="secondary" onClick={() => onPrefill({ ...draft, status: 'wishlist' })}>Thêm vào muốn mua</button>
          <button type="button" className="secondary" onClick={() => onPrefill(draft)}>Đã mua, thêm vào thư viện</button>
        </>
      )}
      <button type="button" className="secondary" onClick={() => noteLater({ isbn: draft.isbn13, title: draft.title || `ISBN ${draft.isbn13}`, draft })}>Ghi tạm, thêm sau</button>
    </div>
  )

  const best = found?.kind === 'have' ? found.books[0] : null
  const others = best ? otherEditions(best, books).filter((b) => !found || found.kind !== 'have' || !found.books.includes(b)) : []
  const usingSaved = !loaded.length && !!saved

  return (
    <div className="card scan buy">
      <div className="buy-head">
        <div>
          <h2>Đã có cuốn này chưa?</h2>
          <p className="muted">Gõ tên sách, tên tác giả, hoặc quét mã vạch ở bìa sau.</p>
        </div>
        <button type="button" className="link" onClick={onCancel}>Đóng</button>
      </div>

      {!books.length ? (
        <p className="state-title" role="status">{online ? 'Đang tải danh mục…' : 'Chưa có danh mục trên máy này, cần mạng để tải lần đầu.'}</p>
      ) : (
        <>
          <div className="buy-input">
            <input type="search" enterKeyHint="search" aria-label="Tên sách, tác giả hoặc ISBN" placeholder="Tên sách, tác giả hoặc ISBN" value={q} onChange={(e) => { setQ(e.target.value); setMsg('') }} />
            <button type="button" className={camera ? 'secondary' : ''} aria-expanded={camera} onClick={() => { setCamera(!camera); setFound(null); setQ('') }}>
              {camera ? 'Tắt camera' : 'Quét mã vạch'}
            </button>
          </div>
          {camera && <Scanner onIsbn={(i) => void check(i)} hint="Giữ mã vạch nằm ngang, đủ sáng" />}

          <div ref={result} aria-live="polite">
            {dq.trim().length >= 2 ? (
              <>
                {typed.ok && !hits.length ? (
                  <div className="buy-verdict v-new">
                    <b>Chưa có mã này trong thư viện</b>
                    <button type="button" className="small-btn" onClick={() => { setQ(''); void check(typed.isbn13) }}>Tra tên sách theo mã</button>
                  </div>
                ) : hits.length ? (
                  <ul className="buy-list">{hits.map(row)}</ul>
                ) : (
                  <div className="buy-verdict v-new">
                    <b>Chưa thấy cuốn nào khớp</b>
                    <span className="small">Thử gõ ít chữ hơn, hoặc gõ tên tác giả.</span>
                  </div>
                )}
                {!typed.ok && dq.trim().length >= 4 && (
                  <details className="buy-more" open={!hits.length}>
                    <summary>Không phải các cuốn trên?</summary>
                    {addActions({ title: dq.trim() })}
                  </details>
                )}
              </>
            ) : found?.kind === 'looking' ? (
              <div className="buy-verdict"><b>Mã này chưa có, đang tra tên sách…</b><span className="small">ISBN {isbnPretty(found.isbn)}</span></div>
            ) : found?.kind === 'have' ? (
              <>
                <div className={`buy-verdict ${haveOf(best!) === 'print' ? 'v-have' : 'v-part'}`}><b>{HAVE[haveOf(best!)].label}</b><span className="small">ISBN {isbnPretty(found.isbn)}</span></div>
                <ul className="buy-list">{found.books.map(row)}</ul>
                {others.length > 0 && <><h3>Bản khác của cuốn này</h3><ul className="buy-list">{others.map(row)}</ul></>}
              </>
            ) : found?.kind === 'new' ? (
              <>
                <div className={`buy-verdict ${found.similar.length ? 'v-part' : 'v-new'}`}>
                  <b>{found.similar.length ? 'Có thể đã có, hãy so lại' : found.draft ? 'Chưa thấy trong thư viện' : 'Chưa có mã này trong thư viện'}</b>
                  {found.draft && <span>{found.draft.title}{found.draft.subtitle ? `: ${found.draft.subtitle}` : ''}</span>}
                  <span className="small">ISBN {isbnPretty(found.isbn)}</span>
                  {!found.similar.length && (
                    <span className="small">
                      {noIsbn.toLocaleString('vi-VN')} cuốn sách giấy của bạn chưa ghi ISBN, nên gõ thêm tên sách để chắc.
                      {!found.draft && (online ? ' Không tra được tên của mã này trên mạng.' : ' Đang mất mạng nên chưa tra được tên sách.')}
                    </span>
                  )}
                </div>
                {found.similar.length > 0 && <ul className="buy-list">{found.similar.map(row)}</ul>}
                {addActions({ ...found.draft, isbn13: found.isbn })}
              </>
            ) : null}
          </div>
          {msg && <p className="small" role="status">{msg}</p>}

          {waiting.length > 0 && (
            <section>
              <h3>Ghi tạm trên máy này</h3>
              <ul className="buy-later">
                {waiting.map((x) => (
                  <li key={x.at}>
                    <span><b>{x.title}</b><span className="muted small"> {fmtWhen(x.at)}</span></span>
                    <span className="buy-later-acts">
                      {online && !offline && loaded.length > 0 && <button type="button" className="link" onClick={() => onPrefill({ ...x.draft, title: x.draft?.title ?? (x.isbn ? undefined : x.title), isbn13: x.isbn })}>Thêm vào thư viện</button>}
                      <button type="button" className="link" onClick={() => setLater(later.filter((y) => y !== x))}>Xóa</button>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <p className="muted small buy-foot">
            {books.length.toLocaleString('vi-VN')} đầu sách
            {usingSaved || offline ? `, bản lưu trên máy${saved?.at ? ` lúc ${fmtWhen(saved.at)}` : ''}` : ''}.{' '}
            {isRemembered()
              ? 'Trang này mở được cả khi mất mạng.'
              : 'Muốn dùng khi mất mạng, hãy đăng nhập lại và chọn “Ghi nhớ trên thiết bị này”.'}
          </p>
        </>
      )}
    </div>
  )
}
