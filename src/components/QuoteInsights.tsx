import { useMemo } from 'react'
import { inTextCite, topicCounts } from '../data/cite'
import { relatedQuotes, thinTopics, topicMatrix, topicPairs } from '../search/quoteInsights'
import type { Book } from '../types/book'
import { roleLabel, type Excerpt } from '../types/excerpt'

const cut = (s: string, n = 260) => (s.length > n ? `${s.slice(0, s.lastIndexOf(' ', n))}…` : s)

/** Nhìn các trích dẫn đang lọc theo quan hệ: chủ đề với sách, chủ đề đi cùng nhau, chỗ còn mỏng, đoạn gần nhau. */
export default function QuoteInsights({
  list,
  books,
  onPick,
  onSearch,
}: {
  list: Excerpt[]
  books: Map<string, Book>
  onPick: (f: { topic: string; book?: string; topic2?: string }) => void
  onSearch: (text: string) => void
}) {
  const m = useMemo(() => topicMatrix(list), [list])
  const pairs = useMemo(() => topicPairs(list), [list])
  const thin = useMemo(() => thinTopics(list), [list])
  const near = useMemo(() => relatedQuotes(list), [list])
  const nTopics = useMemo(() => topicCounts(list).length, [list])
  const nBooks = useMemo(() => new Set(list.filter((e) => e.topics?.length).map((e) => e.bookId)).size, [list])
  if (!nTopics) return <p className="muted">Gắn chủ đề cho trích dẫn để xem chủ đề nào có ở sách nào và còn thiếu gì.</p>
  const max = Math.max(1, ...m.topics.flatMap((t) => m.books.map((b) => m.count(t, b))))
  const one = (e: Excerpt) => (
    <div className="qi-quote">
      <p>“{cut(e.text)}”</p>
      <p className="muted small">{books.get(e.bookId)?.title ?? 'sách đã bị xóa'} {inTextCite(books.get(e.bookId), e)}</p>
    </div>
  )
  return (
    <div className="quote-insights">
      <section>
        <h3>Chủ đề nào có trong sách nào</h3>
        <p className="muted small">
          Số trong ô là số trích dẫn. Bấm vào ô để đọc.
          {(nTopics > m.topics.length || nBooks > m.books.length) && ` Bảng hiện ${m.topics.length}/${nTopics} chủ đề và ${m.books.length}/${nBooks} sách có nhiều trích dẫn nhất.`}
        </p>
        <div className="qi-scroll">
          <table className="qi-matrix">
            <thead>
              <tr>
                <th scope="col">Chủ đề</th>
                {m.books.map((b) => <th scope="col" key={b} title={books.get(b)?.title}>{cut(books.get(b)?.title ?? 'sách đã bị xóa', 42)}</th>)}
              </tr>
            </thead>
            <tbody>
              {m.topics.map((t) => (
                <tr key={t}>
                  <th scope="row"><button type="button" className="linkish" onClick={() => onPick({ topic: t })}>{t}</button></th>
                  {m.books.map((b) => {
                    const n = m.count(t, b)
                    return (
                      <td key={b}>
                        {n > 0 && (
                          <button type="button" style={{ background: `color-mix(in srgb, var(--olive) ${Math.round(12 + (n / max) * 28)}%, transparent)` }} aria-label={`${n} trích dẫn về ${t} trong ${books.get(b)?.title ?? 'sách đã xóa'}`} onClick={() => onPick({ topic: t, book: b })}>{n}</button>
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {near.length > 0 && (
        <section>
          <h3>Đoạn có thể đặt cạnh nhau</h3>
          <p className="muted small">Hai trích dẫn ở hai cuốn khác nhau dùng chung nhiều cụm từ. Đọc cả hai rồi tự xét chúng đồng ý hay trái nhau.</p>
          <ul className="qi-near">
            {near.map((r) => (
              <li key={`${r.a.id}-${r.b.id}`}>
                <div className="qi-pair">{one(r.a)}{one(r.b)}</div>
                <p className="small">Cùng có: {r.shared.join(', ')}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {pairs.length > 0 && (
        <section>
          <h3>Chủ đề hay đi cùng nhau</h3>
          <div className="topic-cloud">
            {pairs.map((p) => (
              <button type="button" className="fmt-pill" key={`${p.a}|${p.b}`} onClick={() => onPick({ topic: p.a, topic2: p.b })}>{p.a} + {p.b} <span className="n">{p.n}</span></button>
            ))}
          </div>
        </section>
      )}

      {thin.length > 0 && (
        <section>
          <h3>Chủ đề còn mỏng</h3>
          <ul className="qi-thin">
            {thin.slice(0, 15).map((t) => (
              <li key={t.topic}>
                <span><b>{t.topic}</b>: {[t.books === 1 && `${t.n} trích dẫn, đều từ một cuốn`, ...t.missing.map((r) => `chưa có ${roleLabel(r).toLowerCase()}`)].filter(Boolean).join('; ')}</span>
                <button type="button" className="secondary small-btn" onClick={() => onSearch(t.topic)}>Tìm thêm trong sách</button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
