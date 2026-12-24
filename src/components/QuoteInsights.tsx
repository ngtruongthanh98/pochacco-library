import { useMemo } from 'react'
import { inTextCite, topicCounts } from '../data/cite'
import { relatedQuotes, roleMatrix, thinTopics, topicMatrix, topicPairs } from '../search/quoteInsights'
import type { Book } from '../types/book'
import { EXCERPT_ROLES, type Excerpt, type ExcerptRole } from '../types/excerpt'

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
  onPick: (f: { topic: string; book?: string; topic2?: string; role?: ExcerptRole }) => void
  onSearch: (text: string) => void
}) {
  const m = useMemo(() => topicMatrix(list), [list])
  const pairs = useMemo(() => topicPairs(list), [list])
  const thin = useMemo(() => thinTopics(list), [list])
  const near = useMemo(() => relatedQuotes(list), [list])
  const nTopics = useMemo(() => topicCounts(list).length, [list])
  const nBooks = useMemo(() => new Set(list.filter((e) => e.topics?.length).map((e) => e.bookId)).size, [list])
  if (!nTopics) return <p className="muted">Gắn chủ đề cho trích dẫn để xem chủ đề nào có ở sách nào và còn thiếu gì.</p>
  const rm = roleMatrix(list)
  const roles = EXCERPT_ROLES.filter((r) => rm.topics.some((t) => rm.count(t, r.key)))
  const roleMax = Math.max(1, ...rm.topics.flatMap((t) => roles.map((r) => rm.count(t, r.key))))
  const single = thin.filter((t) => t.books === 1)
  const gaps = [
    { label: 'Chưa có định nghĩa', of: thin.filter((t) => t.missing.includes('dinh-nghia')) },
    { label: 'Chưa có ý kiến trái chiều', of: thin.filter((t) => t.missing.includes('phan-bien')) },
    // Gần như chủ đề nào cũng từ một cuốn thì nói một câu là đủ.
    { label: 'Mới dựa vào một cuốn', of: single.length > nTopics * 0.7 ? [] : single },
  ].filter((g) => g.of.length)
  const shade = (n: number, top: number) => ({ background: `color-mix(in srgb, var(--olive) ${Math.round(12 + (n / top) * 28)}%, transparent)` })
  const max = Math.max(1, ...m.topics.flatMap((t) => m.books.map((b) => m.count(t, b))))
  const one = (e: Excerpt) => (
    <div className="qi-quote">
      <p>“{cut(e.text)}”</p>
      <p className="muted small">{books.get(e.bookId)?.title ?? 'sách đã bị xóa'} {inTextCite(books.get(e.bookId), e)}</p>
    </div>
  )
  return (
    <div className="quote-insights">
      {roles.length > 0 && (
        <section>
          <h3>Mỗi chủ đề đã có gì</h3>
          <p className="muted small">Số trong ô là số trích dẫn, ô trống là còn thiếu. Bấm vào ô để đọc.{nTopics > rm.topics.length && ` Bảng hiện ${rm.topics.length}/${nTopics} chủ đề có nhiều trích dẫn nhất.`}</p>
          <div className="qi-scroll">
            <table className="qi-matrix">
              <thead><tr><th scope="col">Chủ đề</th>{roles.map((r) => <th scope="col" key={r.key}>{r.label}</th>)}</tr></thead>
              <tbody>
                {rm.topics.map((t) => (
                  <tr key={t}>
                    <th scope="row"><button type="button" className="linkish" onClick={() => onPick({ topic: t })}>{t}</button></th>
                    {roles.map((r) => {
                      const n = rm.count(t, r.key)
                      return <td key={r.key}>{n > 0 && <button type="button" style={shade(n, roleMax)} aria-label={`${n} trích dẫn ${r.label.toLowerCase()} về ${t}`} onClick={() => onPick({ topic: t, role: r.key })}>{n}</button>}</td>
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {nBooks > 2 && <section>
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
                          <button type="button" style={shade(n, max)} aria-label={`${n} trích dẫn về ${t} trong ${books.get(b)?.title ?? 'sách đã xóa'}`} onClick={() => onPick({ topic: t, book: b })}>{n}</button>
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>}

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

      {(gaps.length > 0 || single.length > 0) && (
        <section>
          <h3>Chỗ còn thiếu</h3>
          {single.length > nTopics * 0.7 && <p className="muted small">{single.length}/{nTopics} chủ đề mới dựa vào một cuốn sách. Thêm trích dẫn từ cuốn khác để so sánh được các tác giả.</p>}
          {gaps.length > 0 && <p className="muted small">Bấm vào chủ đề để tìm thêm trong nội dung sách.</p>}
          {gaps.map((g) => (
            <div key={g.label} className="qi-gap">
              <b>{g.label}</b>
              <div className="topic-cloud">
                {g.of.slice(0, 15).map((t) => <button type="button" className="fmt-pill" key={t.topic} onClick={() => onSearch(t.topic)}>{t.topic} <span className="n">{t.n}</span></button>)}
                {g.of.length > 15 && <span className="muted small">và {g.of.length - 15} chủ đề khác</span>}
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  )
}
