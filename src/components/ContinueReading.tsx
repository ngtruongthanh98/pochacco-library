import type { StoreConfig } from '../data/githubStore'
import type { Place, ReadingMap, ReadingStatus, Recent } from '../data/reading'
import { nameToString, type Book, type EbookHolding } from '../types/book'
import Cover from './Cover'

/** Bản điện tử mở được trong app; ưu tiên đúng tệp đang đọc dở. */
export const ebookIndex = (b: Book, fileId?: string) => {
  const ok = (h: Book['holdings'][number]): h is EbookHolding => h.kind === 'ebook' && !!h.fileId && h.storage === 'gdrive'
  const same = fileId ? b.holdings.findIndex((h) => ok(h) && h.fileId === fileId) : -1
  return same >= 0 ? same : b.holdings.findIndex(ok)
}

/** Chỗ đọc mới nhất giữa bản đồng bộ và máy này. */
const newest = (a?: Place, b?: Place) => (!a ? b : !b ? a : a.at >= b.at ? a : b)

const MAX_READING = 6
const MAX_RECENT = 3

/** Đầu trang Thư viện: các cuốn đang đọc, rồi vài cuốn vừa mở trên máy này. */
export default function ContinueReading({ cfg, byId, reading, recents, unsaved, onRead, onOpen, onStatus, onForget, onAll }: {
  cfg: StoreConfig
  byId: Map<string, Book>
  reading: ReadingMap
  recents: Recent[]
  unsaved: boolean
  onRead: (b: Book, holding: number) => void
  onOpen: (b: Book) => void
  onStatus: (b: Book, s: ReadingStatus) => void
  onForget: (id: string) => void
  onAll: () => void
}) {
  const local = new Map(recents.map((r) => [r.id, r.place]))
  const now = Object.entries(reading)
    .filter(([id, e]) => e.status === 'reading' && byId.has(id))
    .map(([id, e]) => ({ book: byId.get(id)!, place: newest(e.place, local.get(id)), at: [e.at, e.place?.at ?? '', local.get(id)?.at ?? ''].sort().at(-1)! }))
    .sort((a, b) => b.at.localeCompare(a.at))
  const opened = recents.filter((r) => byId.has(r.id) && !reading[r.id]?.status).slice(0, MAX_RECENT)
  if (!now.length && !opened.length) return null

  const card = (book: Book, place: Place | undefined, isReading: boolean) => {
    const at = ebookIndex(book, place?.fileId)
    const pct = place?.percent
    return (
      <li key={book.id} className="cont-card">
        <button type="button" className="cont-cover" aria-label={`Xem ${book.title}`} onClick={() => onOpen(book)}>
          <Cover book={book} cfg={cfg} />
        </button>
        <div className="cont-body">
          <button type="button" className="linkish cont-title" onClick={() => onOpen(book)}>{book.title}</button>
          <div className="muted small">{[(book.authors ?? []).map(nameToString)[0], place?.label].filter(Boolean).join(' · ') || 'Sách giấy'}</div>
          {pct !== undefined && (
            <div className="cont-bar" role="progressbar" aria-label="Đã đọc" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct * 100)}>
              <span style={{ width: `${Math.max(2, pct * 100)}%` }} />
            </div>
          )}
          <div className="cont-acts">
            {at >= 0 && <button type="button" className="small-btn" onClick={() => onRead(book, at)}>Đọc tiếp</button>}
            {isReading ? (
              <button type="button" className="link" onClick={() => onStatus(book, 'done')}>Đọc xong</button>
            ) : (
              <>
                <button type="button" className="link" onClick={() => onStatus(book, 'reading')}>Đánh dấu đang đọc</button>
                <button type="button" className="link muted" onClick={() => onForget(book.id)}>Bỏ</button>
              </>
            )}
          </div>
        </div>
      </li>
    )
  }

  return (
    <section className="cont" aria-labelledby="cont-h">
      <div className="cont-head">
        <h2 id="cont-h">Đọc tiếp</h2>
        {now.length > MAX_READING && <button type="button" className="link" onClick={onAll}>Xem cả {now.length} cuốn đang đọc</button>}
      </div>
      <ul className="cont-list">
        {now.slice(0, MAX_READING).map((x) => card(x.book, x.place, true))}
        {opened.map((r) => card(byId.get(r.id)!, r.place, false))}
      </ul>
      {unsaved && <p className="muted small" role="status">Trạng thái đọc đang lưu trên máy này, sẽ đồng bộ khi có mạng.</p>}
    </section>
  )
}
