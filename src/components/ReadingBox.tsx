import { useState } from 'react'
import { READING_OPTIONS, type Place, type ReadingEntry, type ReadingStatus } from '../data/reading'
import type { Book } from '../types/book'

const dmy = (d: string) => d.split('-').reverse().join('/')

/** Trạng thái đọc ở trang chi tiết: bấm lại nút đang chọn để bỏ. Sách chỉ có bản giấy thì tự ghi trang. */
export default function ReadingBox({ book, entry, canOpen, onStatus, onPlace }: {
  book: Book
  entry?: ReadingEntry
  /** Có bản điện tử mở được trong app: trang được ghi tự động khi đọc */
  canOpen: boolean
  onStatus: (s: ReadingStatus | null) => void
  onPlace: (p: Place) => void
}) {
  const st = entry?.status
  const place = entry?.place
  const [page, setPage] = useState(place?.kind === 'print' ? place.pos : '')
  const n = Number(page)
  const tooFar = !!book.pages && n > book.pages
  const facts = [
    st === 'reading' && entry?.started && `Bắt đầu ${dmy(entry.started)}`,
    st === 'done' && entry?.finished && `Đọc xong ${dmy(entry.finished)}`,
    st === 'reading' && place && `đang ở ${place.label}`,
  ].filter(Boolean)
  return (
    <div className="read-box">
      <div className="muted small" id="read-box-h">Trạng thái đọc</div>
      <div className="read-pills" role="group" aria-labelledby="read-box-h">
        {READING_OPTIONS.map((o) => (
          <button key={o.key} type="button" className={`fmt-pill${st === o.key ? ' active' : ''}`} aria-pressed={st === o.key} onClick={() => onStatus(st === o.key ? null : o.key)}>
            {o.label}
          </button>
        ))}
      </div>
      {facts.length > 0 && <div className="small">{facts.join(' · ')}</div>}
      {st === 'reading' && !canOpen && (
        <form
          className="read-page"
          onSubmit={(e) => {
            e.preventDefault()
            if (!n || tooFar) return
            onPlace({ kind: 'print', pos: String(n), label: `trang ${n}${book.pages ? `/${book.pages}` : ''}`, ...(book.pages ? { percent: n / book.pages } : {}), at: new Date().toISOString() })
          }}
        >
          <label className="small">
            Đang ở trang
            <input inputMode="numeric" value={page} onChange={(e) => setPage(e.target.value.replace(/\D/g, ''))} />
          </label>
          <button type="submit" className="small-btn secondary" disabled={!n || tooFar || (place?.kind === 'print' && place.pos === String(n))}>Ghi</button>
          {tooFar && <span className="error">Sách có {book.pages} trang</span>}
        </form>
      )}
    </div>
  )
}
