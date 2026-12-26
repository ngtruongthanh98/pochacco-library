import { useEffect, useMemo, useRef, useState } from 'react'
import type { StoreConfig } from '../data/githubStore'
import type { RefList } from '../data/refLists'
import type { Book } from '../types/book'
import type { Excerpt } from '../types/excerpt'
import { loadTextHistory } from '../data/textHistory'
import { monthlyResearch, researchOverview, THESIS_TOPICS, type TextSnapshot } from '../search/researchReadiness'
import { foldVi } from '../search/normalizeVi'
import { nameToString } from '../types/book'
import { Columns, Tile, nf, pct } from './charts'

export type ResearchInputs = {
  cfg: StoreConfig
  excerpts: Excerpt[]
  excerptsReady: boolean
  refLists: RefList[]
  refsReady: boolean
  onQuotes: (bookId: string) => void
  onRefs: (listId: string) => void
}

export default function ResearchReadiness({ books, texts, textsReady, research, onOpen }: {
  books: Book[]; texts: ReadonlySet<string>; textsReady: boolean; research: ResearchInputs; onOpen: (b: Book) => void
}) {
  const [custom, setCustom] = useState('')
  const [topicType, setTopicType] = useState<'papers' | 'suggested'>('suggested')
  const [selected, setSelected] = useState('')
  const [limit, setLimit] = useState(15)
  const [quoteLimit, setQuoteLimit] = useState(10)
  const [topicSearch, setTopicSearch] = useState('')
  const [snapshots, setSnapshots] = useState<TextSnapshot[]>([])
  const [historyStatus, setHistoryStatus] = useState('')
  const [historyBusy, setHistoryBusy] = useState(false)
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [research.cfg])
  const topics = useMemo(() => {
    const terms = custom.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean)
    return terms.length ? [...THESIS_TOPICS, { id: 'custom', name: 'Đề tài tùy chọn', terms }] : THESIS_TOPICS
  }, [custom])
  const a = useMemo(() => researchOverview(books, research.excerptsReady ? research.excerpts : [], textsReady ? texts : new Set<string>(), research.refsReady ? research.refLists : [], topics), [books, research.excerpts, research.excerptsReady, research.refLists, research.refsReady, texts, textsReady, topics])
  const rows = topicType === 'papers' ? a.papers : a.suggested
  const active = rows.find((r) => r.id === selected) ?? rows[0]
  const selectedBooks = useMemo(() => {
    const q = foldVi(topicSearch.trim())
    return [...(active?.books ?? [])].filter((b) => !q || foldVi([b.title, ...(b.authors ?? []).map(nameToString)].join(' ')).includes(q))
      .sort((x, y) => Number(a.indexed.has(y.id) || a.readable.has(y.id)) - Number(a.indexed.has(x.id) || a.readable.has(x.id)) || (a.byBook.get(y.id)?.length ?? 0) - (a.byBook.get(x.id)?.length ?? 0) || x.title.localeCompare(y.title, 'vi'))
  }, [active, topicSearch, a])
  const months = useMemo(() => monthlyResearch(books, snapshots), [books, snapshots])
  const getHistory = async () => {
    controller.current?.abort()
    const c = new AbortController()
    controller.current = c
    setHistoryBusy(true); setHistoryStatus('Đang đọc mốc lịch sử…')
    try {
      const result = await loadTextHistory(research.cfg, (done, total) => {
        if (!c.signal.aborted) setHistoryStatus(`Đã đọc ${done}/${total} mốc tháng…`)
      }, c.signal)
      if (!c.signal.aborted) { setSnapshots(result); setHistoryStatus('') }
    } catch (error) {
      if (!c.signal.aborted) setHistoryStatus((error as Error).message)
    } finally { if (controller.current === c && !c.signal.aborted) setHistoryBusy(false) }
  }
  const switchTopic = (id: string) => { setSelected(id); setLimit(15); setTopicSearch('') }
  const quotesAvailable = research.excerptsReady
  const showCount = (n: number) => quotesAvailable ? nf(n) : '–'
  return <>
    <section className="card">
      <h3>Mức độ sẵn sàng phục vụ nghiên cứu</h3>
      <div className="tiles stats-kpis">
        <Tile label="Có chữ trong kho" value={textsReady ? nf(a.indexed.size) : '–'} sub={textsReady ? pct(a.indexed.size, a.total) + ' biểu ghi' : 'Chưa đồng bộ kho chữ'} />
        <Tile label="Đã khai thác trích dẫn" value={showCount(a.citedBooks.length)} sub={quotesAvailable ? pct(a.citedBooks.length, a.total) + ' biểu ghi có ≥1 đoạn trích' : 'Chưa tải được trích dẫn'} />
        <Tile label="Trích dẫn đã lưu" value={showCount(a.saved.length)} sub={quotesAvailable ? nf(a.withPage) + ' có ghi số trang' : undefined} />
        <Tile label="Đã đối chiếu" value={showCount(a.checked.length)} sub={quotesAvailable ? pct(a.checked.length, a.saved.length) + ' đoạn trích' : undefined} />
        <Tile label="Có lớp chữ, chờ khai thác" value={textsReady ? nf(a.readable.size) : '–'} sub="Theo metadata; chưa có trong kho chữ" />
        <Tile label="Đã gắn bài viết" value={research.refsReady ? showCount(a.assigned) : '–'} sub="Đoạn trích có liên kết danh mục" />
      </div>
      <p className="muted small">“Đã khai thác” nghĩa là có ít nhất một đoạn trích đã lưu trong Pochacco, không đồng nghĩa đã sử dụng trong luận án. Số liệu theo phạm vi sách đang chọn.</p>
      {!quotesAvailable && <p className="stats-notice" role="status">Chưa tải được kho trích dẫn; không thể xác nhận số lượng.</p>}
      {quotesAvailable && a.citedBooks.length > 0 && <>
        <div className="research-list-head"><h4>Sách đã khai thác</h4><button className="secondary" onClick={() => research.onQuotes('')}>Mở kho trích dẫn</button></div>
        <div className="table-scroll"><table><thead><tr><th scope="col">Sách</th><th scope="col" className="num">Trích dẫn</th><th scope="col" className="num">Đã đối chiếu</th></tr></thead>
          <tbody>{a.citedBooks.slice(0, quoteLimit).map((b) => <tr key={b.id}><td><button className="linkish" onClick={() => onOpen(b)}>{b.title}</button></td><td className="num"><button className="linkish" onClick={() => research.onQuotes(b.id)}>{nf(a.byBook.get(b.id)!.length)}</button></td><td className="num">{nf(a.byBook.get(b.id)!.filter((e) => e.check).length)}</td></tr>)}</tbody>
        </table></div>
        {a.citedBooks.length > quoteLimit && <button className="link" onClick={() => setQuoteLimit((n) => n + 15)}>Xem thêm ({nf(a.citedBooks.length - quoteLimit)} sách)</button>}
      </>}
    </section>
    <section className="card">
      <h3>Mật độ tài liệu theo đề tài</h3>
      <div className="seg"><button className={topicType === 'suggested' ? 'on' : ''} aria-pressed={topicType === 'suggested'} onClick={() => { setTopicType('suggested'); switchTopic('') }}>Nhánh luận án đề xuất</button><button className={topicType === 'papers' ? 'on' : ''} aria-pressed={topicType === 'papers'} onClick={() => { setTopicType('papers'); switchTopic('') }}>Danh mục bài viết</button></div>
      {topicType === 'suggested' ? <>
        <p className="muted small">Gợi ý theo định hướng triết học AI, lao động, chủ thể tính và đạo đức. So khớp từ khóa trong tên sách, danh mục, chủ đề, thẻ và chủ đề đoạn trích; không phải kết luận về nội dung toàn văn. Một sách có thể thuộc nhiều nhóm.</p>
        <label className="stats-filter">Từ khóa đề tài tùy chọn <input type="text" value={custom} placeholder="Ví dụ: tha hóa, trí tuệ nhân tạo" onChange={(e) => { setCustom(e.target.value); switchTopic('custom') }} /></label>
      </> : <p className="muted small">Dựa trên sách và trích dẫn được gắn trực tiếp vào danh mục bài viết. Một sách có thể thuộc nhiều danh mục.</p>}
      {topicType === 'papers' && !research.refsReady ? <p className="stats-notice">Chưa tải được danh mục bài viết.</p> : rows.length ? <>
        <div className="table-scroll"><table className="research-density"><thead><tr><th scope="col">Đề tài</th><th scope="col" className="num">Tài liệu (% kho)</th><th scope="col" className="num">Sẵn chữ</th><th scope="col" className="num">Đã trích</th><th scope="col" className="num">Đoạn trích chủ đề/bài</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.id} className={r.id === active?.id ? 'current' : ''}><td><button className="linkish" aria-pressed={r.id === active?.id} onClick={() => switchTopic(r.id)}>{r.name}</button></td><td className="num">{nf(r.count)} <small>({pct(r.count, a.total)})</small><span className="research-density-track" aria-hidden="true"><span style={{ width: pct(r.count, a.total) }} /></span></td><td className="num">{textsReady ? nf(r.ready) + ' (' + pct(r.ready, r.count) + ')' : '–'}</td><td className="num">{quotesAvailable ? nf(r.quoted) + ' (' + pct(r.quoted, r.count) + ')' : '–'}</td><td className="num">{showCount(r.quotes)}</td></tr>)}</tbody>
        </table></div>
        <p className="muted small">Sẵn chữ = đã có trong kho chữ hoặc ebook được ghi nhận có lớp chữ. Đã trích = sách có đoạn trích bất kỳ; cột cuối chỉ đếm đoạn được gắn đúng chủ đề/bài.</p>
        {active && <div className="research-detail">
          <div className="research-list-head"><h4>{active.name} · {nf(active.count)} tài liệu</h4>{topicType === 'papers' && <button className="secondary" onClick={() => research.onRefs(active.id)}>Mở danh mục</button>}</div>
          {active.terms && <p className="muted small">Từ khóa: {active.terms.join(' · ')}</p>}
          <input type="search" aria-label="Tìm trong tài liệu đề tài" placeholder="Tìm tài liệu trong đề tài…" value={topicSearch} onChange={(e) => { setTopicSearch(e.target.value); setLimit(15) }} />
          {selectedBooks.length > 0 ? <div className="table-scroll"><table><thead><tr><th scope="col">Sách</th><th scope="col">Kho chữ</th><th scope="col" className="num">Trích dẫn</th></tr></thead><tbody>{selectedBooks.slice(0, limit).map((b) => <tr key={b.id}><td><button className="linkish" onClick={() => onOpen(b)}>{b.title}</button><div className="muted small">{(b.authors ?? []).map(nameToString).join(', ')}</div></td><td>{!textsReady ? 'Chưa đồng bộ' : a.indexed.has(b.id) ? 'Đã có' : a.readable.has(b.id) ? 'Có lớp chữ' : 'Chưa xác nhận'}</td><td className="num">{quotesAvailable && a.byBook.has(b.id) ? <button className="linkish" onClick={() => research.onQuotes(b.id)}>{nf(a.byBook.get(b.id)!.length)}</button> : showCount(0)}</td></tr>)}</tbody></table></div> : <p className="muted small">Chưa có sách phù hợp trong phạm vi đang chọn.</p>}
          {selectedBooks.length > limit && <button className="link" onClick={() => setLimit((n) => n + 20)}>Xem thêm ({nf(selectedBooks.length - limit)} sách)</button>}
        </div>}
      </> : <p className="muted">Chưa có danh mục phù hợp.</p>}
    </section>
    <section className="card">
      <div className="research-list-head"><h3>Tiến độ tạo kho chữ 12 tháng</h3><button className="secondary" disabled={historyBusy} onClick={getHistory}>{historyBusy ? 'Đang tải…' : snapshots.length ? 'Cập nhật lịch sử' : 'Tải lịch sử kho chữ'}</button></div>
      <p className="muted small">Đọc lịch sử Git của cả kho chữ hiện tại và kho cũ. Tính số sách/tệp lần đầu thấy ở các mốc cuối tháng (tháng hiện tại tính đến lúc tải). Dựa vào liên kết sách hiện còn trong thư viện, không dùng ngày nhập sách. Không đếm những tệp đã có trước mốc nền hoặc trùng do chuyển kho; không thấy các tệp có rồi bị xóa giữa hai mốc.</p>
      {historyStatus && <p className={historyBusy ? 'muted small' : 'stats-notice'} role="status">{historyStatus}</p>}
      {months.length > 0 && <>
        <div className="tiles stats-kpis"><Tile label="Sách mới có chữ" value={nf(months.reduce((n, m) => n + m.books, 0))} /><Tile label="Tệp chữ mới" value={nf(months.reduce((n, m) => n + m.files, 0))} /><Tile label="Sách có chữ tại mốc cuối" value={nf(months.at(-1)!.total)} /></div>
        <Columns rows={months.map((m) => ({ key: m.month, label: m.month.slice(5) + '/' + m.month.slice(2, 4), count: m.books }))} />
        <div className="table-scroll"><table><thead><tr><th scope="col">Tháng</th><th scope="col" className="num">Sách mới</th><th scope="col" className="num">Tệp mới</th><th scope="col" className="num">Sách có chữ tại mốc</th><th scope="col" className="num">Trích dẫn mới đã lưu</th></tr></thead><tbody>{months.map((m) => <tr key={m.month}><td>{m.month.slice(5)}/{m.month.slice(0,4)}</td><td className="num">{nf(m.books)}</td><td className="num">{nf(m.files)}</td><td className="num">{nf(m.total)}</td><td className="num">{showCount(a.saved.filter((e) => { const d = new Date(e.createdAt); return Number.isFinite(d.getTime()) && new Date(d.getTime() + 7 * 3600000).toISOString().slice(0,7) === m.month }).length)}</td></tr>)}</tbody></table></div>
      </>}
      {!months.length && !historyBusy && !historyStatus && <p className="muted small">Tải khi cần xem tiến độ; chỉ đọc danh sách tệp, không tải nội dung sách.</p>}
    </section>
  </>
}
