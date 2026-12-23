import { useMemo, useState } from 'react'
import { useQuoteTools } from '../data/quoteContext'
import type { Knowledge, KnowledgeItem } from '../knowledge/types'
import { findWork } from '../search/knowledgeBooks'
import { nameToString, type Book } from '../types/book'
import { CopyBtn } from './Quotes'

/** Bảng so các lập trường; trên điện thoại mỗi hàng thành một thẻ. */
export function Stances({ k, onItem }: { k: Knowledge; onItem: (id: string) => void }) {
  const { title = 'Ai nghĩ gì', first = 'Lập trường', intro, heads, rows } = k.stances!
  const name = new Map(k.items.map((i) => [i.id, i.name]))
  return (
    <section>
      <h3>{title}</h3>
      <p className="muted small">{intro}</p>
      <div className="kn-stances" tabIndex={0} role="region" aria-label={`Bảng: ${title}`}>
        <table>
          <thead>
            <tr>
              <th scope="col">{first}</th>
              {heads.map((h) => (
                <th scope="col" key={h}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([id, ...cells]) => (
              <tr key={id}>
                <th scope="row">
                  <button type="button" className="linkish" onClick={() => onItem(id)}>
                    {name.get(id)}
                  </button>
                </th>
                {cells.map((c, i) => (
                  <td key={heads[i]} data-head={heads[i]}>
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

/** Tài liệu nên có mà chưa thấy trong thư viện. */
export const missing = (item: KnowledgeItem, books: Book[]) => (item.need ?? []).filter(([t]) => !findWork(t, books, []))

export function Need({ item, books }: { item: KnowledgeItem; books: Book[] }) {
  const list = useMemo(() => missing(item, books), [item, books])
  if (!list.length) return null
  return (
    <>
      <h4>Nên tìm thêm</h4>
      <ul className="kn-need">
        {list.map(([t, by, why]) => (
          <li key={t}>
            <b>{t}</b> <span className="muted">({by})</span>. {why}.
          </li>
        ))}
      </ul>
    </>
  )
}

export function Gaps({ k, books, counts, onItem }: { k: Knowledge; books: Book[]; counts: Map<string, number>; onItem: (id: string) => void }) {
  const list = useMemo(() => k.items.flatMap((i) => missing(i, books).map((n) => ({ i, n }))), [k, books])
  const empty = k.items.filter((i) => counts.get(i.id) === 0)
  if (!list.length && !empty.length) return null
  return (
    <section>
      <h3>Khoảng trống tài liệu</h3>
      <p className="muted small">Những tài liệu nên có mà chưa thấy trong thư viện. Khi bạn nhập sách đúng nhan đề, dòng đó tự mất.</p>
      <ul className="kn-need">
        {list.map(({ i, n: [t, by, why] }) => (
          <li key={t}>
            <b>{t}</b> <span className="muted">({by})</span>. {why}.{' '}
            <button type="button" className="link" onClick={() => onItem(i.id)}>
              {i.name}
            </button>
          </li>
        ))}
      </ul>
      {empty.length > 0 && (
        <p className="small">
          Chưa có cuốn nào trong tủ nói tới:{' '}
          {empty.map((i, n) => (
            <span key={i.id}>
              {n ? ', ' : ''}
              <button type="button" className="link" onClick={() => onItem(i.id)}>
                {i.name}
              </button>
            </span>
          ))}
          .
        </p>
      )}
      {list.length > 0 && <CopyBtn text={list.map(({ n: [t, by, why] }) => `${t} (${by}). ${why}.`).join('\n')} label="Chép danh sách cần tìm" />}
    </section>
  )
}

const NEW = 'moi'
/** Chọn sách của mục này đưa vào danh mục tài liệu của một bài ở Bàn viết. */
export function AddToPaper({ books }: { books: Book[] }) {
  const { cfg, papers, newPaper, addBooks } = useQuoteTools()
  const list = useMemo(() => [...new Map(books.map((b) => [b.id, b])).values()].slice(0, 15), [books])
  const [paper, setPaper] = useState('')
  const [name, setName] = useState('')
  const [off, setOff] = useState<Set<string>>(() => new Set(list.slice(5).map((b) => b.id)))
  const [done, setDone] = useState<{ id: string; n: number; name: string } | null>(null)
  if (!cfg || !list.length) return null
  const id = paper || papers[0]?.id || NEW
  const cur = papers.find((p) => p.id === id)
  const pick = list.filter((b) => !off.has(b.id) && !cur?.books.includes(b.id))
  const save = () => {
    const title = name.trim()
    const to = cur ? cur.id : newPaper(title)
    addBooks(to, pick.map((b) => b.id))
    setDone({ id: to, n: pick.length, name: cur?.name ?? title })
    setPaper(to)
    setName('')
  }
  return (
    <details className="kn-add">
      <summary>Đưa sách vào bài đang viết</summary>
      <div className="kn-add-row">
        <label>
          Bài
          <select value={id} onChange={(e) => { setPaper(e.target.value); setDone(null) }}>
            {papers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
            <option value={NEW}>Bài mới…</option>
          </select>
        </label>
        {!cur && (
          <label>
            Tên bài mới
            <input value={name} onChange={(e) => setName(e.target.value)} />
          </label>
        )}
      </div>
      <ul>
        {list.map((b) => {
          const has = !!cur?.books.includes(b.id)
          return (
            <li key={b.id}>
              <label className="check">
                <input
                  type="checkbox"
                  checked={has || !off.has(b.id)}
                  disabled={has}
                  onChange={() => setOff((s) => { const n = new Set(s); if (!n.delete(b.id)) n.add(b.id); return n })}
                />
                <span>
                  {b.title} <span className="muted small">{[(b.authors ?? []).map(nameToString)[0], b.year].filter(Boolean).join(', ')}{has ? ' · đã có trong bài' : ''}</span>
                </span>
              </label>
            </li>
          )
        })}
      </ul>
      <button type="button" className="small-btn" disabled={!pick.length || (!cur && !name.trim())} onClick={save}>
        Thêm {pick.length} cuốn
      </button>
      {done && (
        <p className="ok-text" role="status">
          Đã thêm {done.n} cuốn vào “{done.name}”. <a href={`#/ban-viet/${encodeURIComponent(done.id)}`}>Mở bài ở Bàn viết</a>
        </p>
      )}
    </details>
  )
}
