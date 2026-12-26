import { useMemo, useState } from 'react'
import { RESEARCH_LABEL, researchStats, type ResearchState } from '../search/researchStats'
import { foldVi } from '../search/normalizeVi'
import { nameToString, type Book } from '../types/book'
import { nf, pct } from './charts'

const KEYS = Object.keys(RESEARCH_LABEL) as ResearchState[]

export default function ResearchStats({ books, texts, textsReady, onOpen }: {
  books: Book[]
  texts: ReadonlySet<string>
  textsReady: boolean
  onOpen: (b: Book) => void
}) {
  const grouped = useMemo(() => researchStats(books, texts), [books, texts])
  const total = KEYS.reduce((sum, key) => sum + grouped[key].length, 0)
  const [selected, setSelected] = useState<ResearchState>('readable')
  const [q, setQ] = useState('')
  const [limit, setLimit] = useState(20)
  const rows = useMemo(() => {
    const query = foldVi(q.trim())
    return grouped[selected].filter((b) => !query || foldVi([b.title, ...((b.authors ?? []).map(nameToString))].join(' ')).includes(query))
      .sort((a, b) => a.title.localeCompare(b.title, 'vi'))
  }, [grouped, selected, q])
  return (
    <section className="card research-stats">
      <h3>Tiến độ số hóa & khai thác nghiên cứu</h3>
      <p className="muted small">Mỗi biểu ghi chỉ thuộc một nhóm, ưu tiên bản có chữ dễ khai thác nhất. Có chữ trong kho tra cứu không đồng nghĩa đã số hóa toàn bộ cuốn sách.</p>
      {!textsReady && <p role="status" className="stats-notice">Kho chữ chưa được đồng bộ. Trạng thái bên dưới chỉ mang tính tạm thời; không kết luận sách chưa được số hóa.</p>}
      <div className="research-progress" role="group" aria-label="Lọc theo trạng thái số hóa">
        {KEYS.map((key) => (
          <button key={key} className={selected === key ? 'research-row active' : 'research-row'} aria-pressed={selected === key} onClick={() => { setSelected(key); setLimit(20) }}>
            <span>{RESEARCH_LABEL[key]}</span>
            <b>{nf(grouped[key].length)} <small>{pct(grouped[key].length, total)}</small></b>
            <span className="research-track" aria-hidden="true"><span style={{ width: pct(grouped[key].length, total) }} /></span>
          </button>
        ))}
      </div>
      <div className="research-list-head">
        <h4>{RESEARCH_LABEL[selected]} · {nf(rows.length)} cuốn</h4>
        <input type="search" placeholder="Tìm tên sách, tác giả…" aria-label="Lọc danh sách số hóa" value={q} onChange={(e) => { setQ(e.target.value); setLimit(20) }} />
      </div>
      {rows.length ? <div className="table-scroll"><table>
        <thead><tr><th scope="col">Sách</th><th scope="col" className="num">Năm</th><th scope="col" className="num">Trang</th></tr></thead>
        <tbody>{rows.slice(0, limit).map((b) => <tr key={b.id}>
          <td><button className="linkish" onClick={() => onOpen(b)}>{b.title}</button><div className="muted small">{(b.authors ?? []).map(nameToString).join(', ')}</div></td>
          <td className="num">{b.year ?? '–'}</td><td className="num">{b.pages ? nf(b.pages) : '–'}</td>
        </tr>)}</tbody>
      </table></div> : <p className="muted small">Không có sách phù hợp.</p>}
      {rows.length > limit && <button className="link" onClick={() => setLimit((n) => n + 20)}>Xem thêm ({nf(rows.length - limit)} cuốn)</button>}
      <p className="muted small">Ưu tiên ebook có lớp chữ để khai thác trích dẫn trước; tiếp theo là PDF ảnh quét, rồi sách giấy. Lớp chữ dựa trên metadata, không phải kiểm tra trực tiếp từng tệp.</p>
    </section>
  )
}
