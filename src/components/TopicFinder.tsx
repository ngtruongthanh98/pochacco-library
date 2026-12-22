import { useEffect, useMemo, useState } from 'react'
import type { RefList } from '../data/refLists'
import { loadState, saveState, type Saved } from '../data/topicFinderState'
import type { StoreConfig } from '../data/githubStore'
import { checkBook } from '../data/references'
import { analyseTopic, buildTopicIndex, conceptOf, findByTopic, type Concept, type Found } from '../search/topicFinder'
import { nameToString, type Book } from '../types/book'
import Cover from './Cover'

const EXAMPLE = 'Tha hóa lao động sáng tạo trong thời đại trí tuệ nhân tạo'
const FIRST = 6

export default function TopicFinder({
  cfg,
  books,
  lists,
  onBack,
  onCreate,
  onAdd,
  onOpenBook,
}: {
  cfg: StoreConfig
  books: Book[]
  lists: RefList[]
  onBack: (listId: string | null) => void
  onCreate: (name: string, ids: string[]) => void
  onAdd: (listId: string, ids: string[]) => void
  onOpenBook: (b: Book) => void
}) {
  const [s, setS] = useState<Saved>(loadState)
  const patch = (p: Partial<Saved>) => setS((x) => ({ ...x, ...p }))
  useEffect(() => saveState(s), [s])
  const [word, setWord] = useState('')
  const [open, setOpen] = useState<Set<string>>(() => new Set())
  const [done, setDone] = useState<string | null>(null)

  const index = useMemo(() => (s.ran ? buildTopicIndex(books) : null), [books, s.ran])
  const analysis = useMemo(() => (index && s.ran ? analyseTopic(s.ran, index) : null), [index, s.ran])
  const concepts = useMemo(() => {
    const all = [...(analysis?.concepts ?? []), ...s.extra.map(conceptOf)]
    return [...new Map(all.map((c) => [c.id, c])).values()]
  }, [analysis, s.extra])
  const active = useMemo(() => concepts.filter((c) => !s.off.includes(c.id)), [concepts, s.off])
  const result = useMemo(() => (index && active.length ? findByTopic(active, index) : null), [index, active])

  const target = lists.find((l) => l.id === s.target)
  const already = new Set(target?.books ?? [])
  const picked = s.picked.filter((id) => !already.has(id))
  const toggle = (ids: string[], on: boolean) => {
    setDone(null)
    setS((x) => ({ ...x, picked: on ? [...new Set([...x.picked, ...ids])] : x.picked.filter((id) => !ids.includes(id)) }))
  }
  const has = (b: Book, kind: 'print' | 'ebook') => b.holdings.some((h) => h.kind === kind)
  const show = (x: Found) => s.only === 'all' || has(x.book, s.only) || x.more.some((b) => has(b, s.only as 'print' | 'ebook'))
  const find = (text: string) => {
    if (!text.trim()) return
    setDone(null)
    setOpen(new Set())
    // Đề tài mới: bỏ các tùy chỉnh cũ, nhưng giữ sách đã chọn.
    patch({ text, ran: text.trim(), off: [], extra: [] })
  }
  const addWord = () => {
    const w = word.trim()
    if (!w) return
    const c = conceptOf(w)
    patch({ extra: s.extra.includes(w) ? s.extra : [...s.extra, w], off: s.off.filter((x) => x !== c.id) })
    setWord('')
  }

  const save = () => {
    if (!picked.length) return
    if (target) {
      onAdd(target.id, picked)
      setDone(`Đã thêm ${picked.length} cuốn vào «${target.name}».`)
      patch({ picked: [] })
    } else {
      patch({ picked: [] })
      onCreate(s.ran.length > 90 ? `${s.ran.slice(0, 87).trim()}…` : s.ran, picked)
    }
  }

  const row = (x: Found) => {
    const b = x.book
    const inList = already.has(b.id)
    const on = inList || s.picked.includes(b.id)
    const miss = checkBook(b, target?.style ?? 'apa').filter((i) => i.level === 'error')
    const direct = x.matches.filter((m) => !m.near)
    const near = x.matches.filter((m) => m.near)
    return (
      <li key={b.id} className={`topic-row${on ? ' on' : ''}`}>
        <input type="checkbox" checked={on} disabled={inList} onChange={(e) => toggle([b.id], e.target.checked)} aria-label={`Chọn ${b.title}`} />
        <Cover book={b} cfg={cfg} />
        <div className="topic-body">
          <button type="button" className="linkish topic-title" onClick={() => onOpenBook(b)}>
            {b.title}
          </button>
          <div className="meta">{[(b.authors ?? b.editors ?? []).map(nameToString).join(', '), b.publisher, b.year].filter(Boolean).join(' · ') || 'Chưa có thông tin xuất bản'}</div>
          <div className="topic-why">
            {direct.map((m) => (
              <span key={m.concept} title={`Thấy ở ${m.where}`}>{m.label}</span>
            ))}
            {near.map((m) => (
              <span key={m.concept} className="near" title={`Liên quan tới “${m.label}”, thấy ở ${m.where}`}>gần với {m.label}</span>
            ))}
          </div>
          <div className="topic-tags">
            {has(b, 'print') && <span className="tag">Bản giấy</span>}
            {has(b, 'ebook') && <span className="tag olive">Sách điện tử</span>}
            {inList && <span className="tag">Đã có trong danh mục</span>}
            {miss.length > 0 && <span className="refs-flag error">Thiếu {miss.map((i) => i.text).join(', ')}</span>}
            {x.more.length > 0 && (
              <details>
                <summary>{x.more.length} cuốn khác cùng bộ hoặc cùng nhan đề</summary>
                <ul>
                  {x.more.slice(0, 60).map((m) => (
                    <li key={m.id}>
                      <label className="check">
                        <input type="checkbox" checked={already.has(m.id) || s.picked.includes(m.id)} disabled={already.has(m.id)} onChange={(e) => toggle([m.id], e.target.checked)} />
                        {[m.title, m.publisher, m.year].filter(Boolean).join(' · ')}
                      </label>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        </div>
      </li>
    )
  }
  const section = (key: string, title: string, note: string, items: Found[]) => {
    const list = items.filter(show)
    if (!list.length) return null
    const all = open.has(key)
    const seen = all ? list.slice(0, 100) : list.slice(0, FIRST)
    const free = seen.map((x) => x.book.id).filter((id) => !already.has(id))
    const full = free.length > 0 && free.every((id) => s.picked.includes(id))
    return (
      <section key={key} className="topic-sec">
        <div className="section-head">
          <h3>
            {title} <span className="muted small">({list.length})</span>
          </h3>
          <button type="button" className="link" onClick={() => toggle(free, !full)}>
            {full ? 'Bỏ chọn' : 'Chọn'} {free.length} cuốn đang hiện
          </button>
        </div>
        {note && <p className="muted small">{note}</p>}
        <ul className="topic-list">{seen.map(row)}</ul>
        {list.length > FIRST && (
          <button
            type="button"
            className="secondary small-btn"
            onClick={() =>
              setOpen((o) => {
                const n = new Set(o)
                if (all) n.delete(key)
                else n.add(key)
                return n
              })
            }
          >
            {all ? 'Thu gọn' : `Xem thêm ${Math.min(list.length, 100) - FIRST} cuốn`}
          </button>
        )}
      </section>
    )
  }
  const chip = (c: Concept) => {
    const on = !s.off.includes(c.id)
    return (
      <button key={c.id} type="button" className={`chip${on ? ' on' : ''}`} aria-pressed={on} title={c.broad ? 'Khái niệm rộng: chỉ dùng để xếp hạng, không tự kéo sách vào' : [...c.forms, ...c.near].slice(0, 14).map((f) => f.replace(/^=/, '')).join(', ')} onClick={() => patch({ off: on ? [...s.off, c.id] : s.off.filter((x) => x !== c.id) })}>
        {c.label}
        {c.broad ? ' (rộng)' : ''}
      </button>
    )
  }

  const nothing = result && !result.core.filter(show).length && !result.byConcept.some((g) => g.items.some(show))
  return (
    <section className="card refs topic-finder">
      <button className="link back" onClick={() => onBack(target?.id ?? null)}>
        ← {target ? target.name : 'Các danh mục'}
      </button>
      <h2>Tìm sách theo đề tài</h2>
      <p className="muted">
        Dán tên đề tài, từ khóa hoặc cả đoạn tóm tắt. App nhận ra các khái niệm, tìm thêm từ đồng nghĩa Việt – Anh và tác phẩm nền trong thư viện của bạn.
      </p>
      <form
        className="topic-form"
        onSubmit={(e) => {
          e.preventDefault()
          find(s.text)
        }}
      >
        <textarea rows={3} value={s.text} onChange={(e) => patch({ text: e.target.value })} placeholder={EXAMPLE} aria-label="Đề tài" />
        <div className="actions">
          {!s.ran && !s.text && (
            <button type="button" className="link" onClick={() => find(EXAMPLE)}>
              Thử với ví dụ
            </button>
          )}
          <button type="submit" disabled={!s.text.trim()}>Tìm sách</button>
        </div>
      </form>

      {analysis && (
        <div className="topic-concepts">
          <div className="muted small">Khái niệm nhận ra. Chạm để bỏ hoặc lấy lại:</div>
          <div className="chips">{concepts.map(chip)}</div>
          <form
            className="refs-new"
            onSubmit={(e) => {
              e.preventDefault()
              addWord()
            }}
          >
            <input value={word} onChange={(e) => setWord(e.target.value)} placeholder="Thêm khái niệm, tên người hoặc tên sách" aria-label="Thêm khái niệm" />
            <button type="submit" className="secondary" disabled={!word.trim()}>+ Thêm</button>
          </form>
          {[...analysis.missing, ...(result?.empty.map((c) => c.label) ?? [])].length > 0 && (
            <p className="topic-missing">
              Thư viện chưa có cuốn nào về: <b>{[...analysis.missing, ...(result?.empty.map((c) => c.label) ?? [])].join(', ')}</b>. Có thể cần tìm thêm ở ngoài.
            </p>
          )}
          {!concepts.length && <p className="muted">Chưa nhận ra khái niệm nào. Thêm vài từ khóa ở ô trên.</p>}
        </div>
      )}

      {result && (
        <>
          <div className="fmt-filter" role="group" aria-label="Lọc theo dạng">
            {([['all', 'Mọi dạng'], ['ebook', 'Có bản điện tử'], ['print', 'Có bản giấy']] as const).map(([k, l]) => (
              <button key={k} type="button" className={`fmt-pill ${s.only === k ? 'active' : ''}`} aria-pressed={s.only === k} onClick={() => patch({ only: k })}>
                {l}
              </button>
            ))}
          </div>
          {section('core', 'Sát đề tài nhất', 'Khớp từ hai khái niệm trở lên.', result.core)}
          {result.byConcept.map((g) => section(g.concept.id, g.concept.label, '', g.items))}
          {nothing && <p className="muted">Không có cuốn nào khớp. Thử bỏ bộ lọc dạng sách hoặc thêm khái niệm khác.</p>}
          <p className="muted small">
            Kết quả dựa trên nhan đề, chủ đề, tác giả và mô tả đã ghi, chưa đọc nội dung bên trong sách. Cuốn chưa ghi chủ đề có thể bị sót.
          </p>
        </>
      )}

      {(picked.length > 0 || done) && (
        <div className="topic-bar" role="status">
          {picked.length > 0 ? (
            <>
              <span>
                Đã chọn <b>{picked.length}</b> cuốn
              </span>
              <select value={target ? target.id : 'moi'} onChange={(e) => patch({ target: e.target.value })} aria-label="Thêm vào danh mục">
                <option value="moi">Danh mục mới theo tên đề tài</option>
                {[...lists].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map((l) => (
                  <option key={l.id} value={l.id}>{l.name}</option>
                ))}
              </select>
              <button type="button" onClick={save}>{target ? 'Thêm vào danh mục' : 'Tạo danh mục'}</button>
              <button type="button" className="link" onClick={() => patch({ picked: [] })}>Bỏ chọn</button>
            </>
          ) : (
            <>
              <span>{done}</span>
              <button type="button" className="secondary small-btn" onClick={() => onBack(target?.id ?? null)}>Xem danh mục</button>
            </>
          )}
        </div>
      )}
    </section>
  )
}
