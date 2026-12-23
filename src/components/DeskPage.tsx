import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { inTextCite, pageKey, pageLabel } from '../data/cite'
import {
  checkDesk,
  citeToken,
  daysLeft,
  DESK_STATUS,
  deskWord,
  deskWords,
  dueText,
  emptyDesk,
  exportDesk,
  headNumbers,
  isOpen,
  keyFor,
  newId,
  newSection,
  parseOutline,
  quoteToken,
  quoteUse,
  statusLabel,
  TEMPLATES,
  wordCount,
  type Desk,
  type DeskStatus,
  type Section,
} from '../data/desk'
import { useDesks, type SaveState } from '../data/deskStore'
import type { StoreConfig } from '../data/githubStore'
import { READING_OPTIONS, type ReadingMap, type ReadingStatus } from '../data/reading'
import type { RefList } from '../data/refLists'
import { checkBook, STYLES } from '../data/references'
import { foldVi } from '../search/normalizeVi'
import { nameToString, type Book } from '../types/book'
import { EXCERPT_ROLES, roleLabel, type Excerpt } from '../types/excerpt'
import { ConfirmDialog } from './ConfirmDialog'
import { QuoteCard, type ExcerptActions } from './Quotes'
import './desk.css'

type Tab = 'viet' | 'sach' | 'trich-dan' | 'xuat'
const TABS: { key: Tab; label: string }[] = [
  { key: 'viet', label: 'Bài viết' },
  { key: 'sach', label: 'Sách' },
  { key: 'trich-dan', label: 'Trích dẫn' },
  { key: 'xuat', label: 'Xuất bài' },
]
const SAVE: Record<SaveState, string> = { saved: 'Đã lưu', waiting: 'Đã giữ trên máy này, sắp lưu lên kho', saving: 'Đang lưu…', failed: 'Chưa lưu được lên kho, vẫn giữ trên máy này' }
const num = (n: number) => n.toLocaleString('vi-VN')
const viDate = (d: string) => d.split('-').reverse().join('/')
const authors = (b: Book) => (b.authors?.length ? b.authors : b.editors ?? []).map(nameToString).join(', ')

type Props = {
  cfg: StoreConfig
  /** Mã bài đang mở, null là trang chung */
  view: string | null
  lists: RefList[]
  excerpts: Excerpt[]
  books: Map<string, Book>
  reading: ReadingMap
  allTopics: string[]
  actions: ExcerptActions
  onView: (id: string | null) => void
  onCreate: (name: string) => string
  /** Danh mục của bài đã bị xóa: lập lại đúng mã cũ */
  onRestore: (id: string, name: string, books: string[]) => void
  onPatch: (id: string, patch: Partial<Pick<RefList, 'books' | 'style' | 'numbered' | 'name'>>) => void
  onStatus: (b: Book, s: ReadingStatus | null) => void
  onOpenBook: (b: Book) => void
  onRead: (b: Book, i: number) => void
  onPickMore: (id: string) => void
  onFind: (list: RefList) => void
  onRefs: (id: string) => void
}

export default function DeskPage(p: Props) {
  const store = useDesks(p.cfg)
  const list = p.view ? p.lists.find((l) => l.id === p.view) : undefined
  const desk = p.view ? store.desks.get(p.view) : undefined
  if (!p.view) return <DeskHome {...p} store={store} />
  if (!desk && !store.ready) return <p className="card muted">Đang mở bài viết…</p>
  if (!list)
    return (
      <section className="card desk">
        <button className="link back" onClick={() => p.onView(null)}>
          ← Bàn viết
        </button>
        <h2>{desk ? desk.name : 'Không thấy bài này'}</h2>
        {desk ? (
          <>
            <p>Danh mục tài liệu của bài đã bị xóa, nhưng phần viết vẫn còn. Lập lại danh mục từ các cuốn đang dẫn trong bài để viết tiếp.</p>
            <div className="desk-row">
              <button onClick={() => p.onRestore(desk.id, desk.name, [...new Set([...Object.values(desk.keys), ...Object.keys(desk.books)])].filter((id) => p.books.has(id)))}>Lập lại danh mục</button>
            </div>
          </>
        ) : (
          <p className="muted">Bài có thể đã bị xóa ở máy khác, hoặc danh mục tài liệu chưa tải xong.</p>
        )}
      </section>
    )
  return <Paper key={list.id} {...p} store={store} list={list} desk={desk ?? emptyDesk(list.id, list.name)} />
}

function Due({ desk }: { desk: Desk }) {
  if (!desk.deadline) return null
  const n = daysLeft(desk.deadline)
  const open = isOpen(desk.status)
  return (
    <span className={`desk-due ${!open ? '' : n < 0 ? 'late' : n <= 7 ? 'soon' : ''}`}>
      Hạn {viDate(desk.deadline)}
      {open ? `, ${dueText(n).replace(/^hạn /, '')}` : ''}
    </span>
  )
}

// ---------------- Trang chung ----------------

function DeskHome({ lists, excerpts, books, reading, onView, onCreate, store }: Props & { store: ReturnType<typeof useDesks> }) {
  const [name, setName] = useState('')
  const [deadline, setDeadline] = useState('')
  const [tpl, setTpl] = useState(-1)
  const rows = useMemo(() => {
    const ids = [...new Set([...store.desks.keys(), ...lists.map((l) => l.id)])]
    return ids.map((id) => ({ id, list: lists.find((l) => l.id === id), desk: store.desks.get(id) }))
  }, [lists, store.desks])
  const active = rows
    .filter((r) => r.desk && isOpen(r.desk.status))
    .sort((a, b) => (a.desk!.deadline ?? '9999').localeCompare(b.desk!.deadline ?? '9999') || b.desk!.updatedAt.localeCompare(a.desk!.updatedAt))
  const rest = rows.filter((r) => r.desk && !isOpen(r.desk.status)).sort((a, b) => b.desk!.updatedAt.localeCompare(a.desk!.updatedAt))
  const fresh = rows.filter((r) => !r.desk)
  const create = () => {
    const n = name.trim()
    if (!n) return
    const id = onCreate(n)
    store.update(id, n, (d) => ({ ...d, status: 'writing', ...(deadline ? { deadline } : {}), sections: tpl >= 0 ? parseOutline(TEMPLATES[tpl].outline) : [] }))
    onView(id)
  }
  const card = (r: (typeof rows)[number]) => {
    const d = r.desk
    const ids = (r.list?.books ?? []).filter((id) => books.has(id))
    const done = ids.filter((id) => reading[id]?.status === 'done').length
    const words = d ? deskWords(d) : 0
    const quotes = excerpts.filter((e) => e.papers?.includes(r.id)).length
    return (
      <li key={r.id}>
        <button type="button" className="desk-card" onClick={() => onView(r.id)}>
          <b>{r.list?.name ?? d?.name}</b>
          {d && (
            <span className="desk-row">
              <span className={`desk-st ${d.status}`}>{statusLabel(d.status)}</span>
              <Due desk={d} />
            </span>
          )}
          {d?.venue && <span className="muted small">{d.venue}</span>}
          <span className="muted small">
            {[d && `${num(words)}${d.limit ? `/${num(d.limit)}` : ''} từ`, `${ids.length} cuốn${done ? `, đã đọc ${done}` : ''}`, `${quotes} trích dẫn`].filter(Boolean).join(' · ')}
          </span>
          {!!d?.limit && (
            <span className="desk-bar" aria-hidden="true">
              <i className={words > d.limit ? 'over' : ''} style={{ width: `${Math.min(100, (words / d.limit) * 100)}%` }} />
            </span>
          )}
        </button>
      </li>
    )
  }
  return (
    <section className="card desk">
      <h2>Bàn viết</h2>
      <p className="muted">Mỗi bài một trang: dàn ý và phần viết, sách cần đọc, trích dẫn đã gom, hạn nộp, danh mục tài liệu tham khảo.</p>
      <form
        className="desk-new"
        onSubmit={(e) => {
          e.preventDefault()
          create()
        }}
      >
        <label className="grow">
          Tên bài mới
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nhan đề, sửa lại sau cũng được" />
        </label>
        <label>
          Hạn nộp
          <input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
        </label>
        <label>
          Dàn ý mẫu
          <select value={tpl} onChange={(e) => setTpl(Number(e.target.value))}>
            <option value={-1}>Để trống</option>
            {TEMPLATES.map((t, i) => (
              <option key={t.name} value={i}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <button disabled={!name.trim()}>Tạo bài</button>
      </form>
      {store.error && <p className="desk-warn">Chưa đồng bộ được với kho: {store.error}</p>}
      {!store.ready && !rows.length && <p className="muted">Đang tải các bài…</p>}
      {active.length > 0 && (
        <>
          <h3>Đang làm</h3>
          <ul className="desk-cards">{active.map(card)}</ul>
        </>
      )}
      {fresh.length > 0 && (
        <>
          <h3>Danh mục tài liệu chưa có phần viết</h3>
          <p className="muted small">Mở một danh mục để viết tiếp từ các cuốn đã gom.</p>
          <ul className="desk-cards">{fresh.map(card)}</ul>
        </>
      )}
      {rest.length > 0 && (
        <details className="desk-old">
          <summary>Đã nộp hoặc đã xong ({rest.length})</summary>
          <ul className="desk-cards">{rest.map(card)}</ul>
        </details>
      )}
    </section>
  )
}

// ---------------- Một bài ----------------

type PaperProps = Props & { store: ReturnType<typeof useDesks>; list: RefList; desk: Desk }

function Paper(props: PaperProps) {
  const { list, desk, books, excerpts, store, onView, onPatch } = props
  const [tab, setTab] = useState<Tab>('viet')
  const [active, setActive] = useState<string | null>(() => desk.sections.find((s) => !s.text.trim())?.id ?? desk.sections[0]?.id ?? null)
  const [ask, setAsk] = useState(false)
  const update = (fn: (d: Desk) => Desk) => store.update(list.id, list.name, (d) => ({ ...fn(d), name: list.name }))
  const quotes = useMemo(() => excerpts.filter((e) => e.papers?.includes(list.id)), [excerpts, list.id])
  const words = deskWords(desk)
  const goSection = (id: string) => {
    setTab('viet')
    setActive(id)
    window.setTimeout(() => document.getElementById(`muc-${id}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 60)
  }
  const readable = list.books.filter((id) => books.has(id))
  const count: Record<Tab, number | null> = { viet: null, sach: readable.length, 'trich-dan': quotes.length, xuat: null }
  return (
    <section className="card desk">
      <div className="desk-top">
        <button className="link back" onClick={() => onView(null)}>
          ← Bàn viết
        </button>
        <span className={`desk-save ${store.state}`} role="status" title={store.error ?? undefined}>
          {SAVE[store.state]}
          {store.state === 'failed' && (
            <button className="link" onClick={() => void store.flush()}>
              Thử lại
            </button>
          )}
        </span>
      </div>
      <TitleEdit name={list.name} onSave={(name) => {
        onPatch(list.id, { name })
        store.update(list.id, name, (d) => ({ ...d, name }))
      }} />
      <Info desk={desk} update={update} words={words} />
      <div className="desk-tabs" role="tablist" aria-label="Các phần của bài">
        {TABS.map((t) => (
          <button key={t.key} role="tab" aria-selected={tab === t.key} className={tab === t.key ? 'on' : ''} onClick={() => setTab(t.key)}>
            {t.label}
            {count[t.key] !== null && <span className="muted"> {count[t.key]}</span>}
          </button>
        ))}
      </div>
      {tab === 'viet' && <Writer {...props} update={update} quotes={quotes} active={active} setActive={setActive} />}
      {tab === 'sach' && <Shelf {...props} update={update} quotes={quotes} />}
      {tab === 'trich-dan' && <Quotes {...props} update={update} quotes={quotes} goSection={goSection} />}
      {tab === 'xuat' && <Finish {...props} update={update} quotes={quotes} goSection={goSection} goTab={setTab} />}
      <div className="desk-foot">
        <button className="link" onClick={() => setAsk(true)}>
          Xóa phần viết của bài này
        </button>
      </div>
      {ask && (
        <ConfirmDialog
          title="Xóa phần viết?"
          text={`Xóa dàn ý, ${num(words)} từ đã viết, hạn nộp và việc cần làm của “${list.name}”. Danh mục tài liệu và trích dẫn vẫn giữ nguyên.`}
          confirmLabel="Xóa phần viết"
          cancelLabel="Giữ lại"
          danger
          onCancel={() => setAsk(false)}
          onConfirm={() => {
            setAsk(false)
            store.remove(list.id)
            onView(null)
          }}
        />
      )}
    </section>
  )
}

function TitleEdit({ name, onSave }: { name: string; onSave: (n: string) => void }) {
  const [val, setVal] = useState<string | null>(null)
  if (val === null)
    return (
      <div className="desk-title">
        <h2>{name}</h2>
        <button className="link" onClick={() => setVal(name)}>
          Đổi tên
        </button>
      </div>
    )
  const done = () => {
    if (val.trim() && val.trim() !== name) onSave(val.trim())
    setVal(null)
  }
  return (
    <form
      className="desk-title"
      onSubmit={(e) => {
        e.preventDefault()
        done()
      }}
    >
      <input autoFocus aria-label="Tên bài" value={val} onChange={(e) => setVal(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setVal(null)} />
      <button className="small-btn">Lưu tên</button>
    </form>
  )
}

function Info({ desk, update, words }: { desk: Desk; update: (fn: (d: Desk) => Desk) => void; words: number }) {
  const [task, setTask] = useState('')
  const left = desk.tasks.filter((t) => !t.done).length
  const put = <K extends keyof Desk>(k: K, v: Desk[K] | undefined) =>
    update((d) => {
      const n = { ...d, [k]: v }
      if (v === undefined || v === '') delete n[k]
      return n
    })
  return (
    <div className="desk-info">
      <div className="desk-row desk-meta">
        <label>
          <span>Trạng thái</span>
          <select value={desk.status} onChange={(e) => put('status', e.target.value as DeskStatus)}>
            {DESK_STATUS.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Hạn nộp</span>
          <input type="date" value={desk.deadline ?? ''} onChange={(e) => put('deadline', e.target.value || undefined)} />
        </label>
        <label>
          <span>Giới hạn số từ</span>
          <input type="number" min={0} step={100} inputMode="numeric" value={desk.limit ?? ''} onChange={(e) => put('limit', Math.max(0, Math.round(Number(e.target.value))) || undefined)} />
        </label>
        <label className="grow">
          <span>Nơi gửi</span>
          <input value={desk.venue ?? ''} placeholder="Tên hội thảo hoặc tạp chí" onChange={(e) => put('venue', e.target.value)} />
        </label>
      </div>
      <p className="desk-sum">
        <Due desk={desk} />
        <span className={desk.limit && words > desk.limit ? 'desk-over' : ''}>
          {num(words)}
          {desk.limit ? `/${num(desk.limit)}` : ''} từ
        </span>
      </p>
      <details className="desk-tasks">
        <summary>Việc cần làm{desk.tasks.length ? ` (còn ${left}/${desk.tasks.length})` : ''}</summary>
        <ul>
          {desk.tasks.map((t) => (
            <li key={t.id}>
              <label className="check">
                <input type="checkbox" checked={!!t.done} onChange={(e) => update((d) => ({ ...d, tasks: d.tasks.map((x) => (x.id === t.id ? { ...x, done: e.target.checked } : x)) }))} />
                <span className={t.done ? 'done' : ''}>{t.text}</span>
              </label>
              <button className="link" aria-label={`Bỏ việc ${t.text}`} onClick={() => update((d) => ({ ...d, tasks: d.tasks.filter((x) => x.id !== t.id) }))}>
                Bỏ
              </button>
            </li>
          ))}
        </ul>
        <form
          className="desk-row"
          onSubmit={(e) => {
            e.preventDefault()
            if (!task.trim()) return
            const text = task.trim()
            update((d) => ({ ...d, tasks: [...d.tasks, { id: newId(), text }] }))
            setTask('')
          }}
        >
          <input className="grow" value={task} onChange={(e) => setTask(e.target.value)} placeholder="Ví dụ: gửi tóm tắt, xin nhận xét, sửa theo mẫu" aria-label="Việc mới" />
          <button className="secondary small-btn" disabled={!task.trim()}>
            Thêm việc
          </button>
        </form>
      </details>
    </div>
  )
}

// ---------------- Dàn ý và bài viết ----------------

type PartProps = PaperProps & { update: (fn: (d: Desk) => Desk) => void; quotes: Excerpt[] }

/** Ô viết tự cao theo chữ. */
function useAutoHeight(value: string) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const y = window.scrollY
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight + 4}px`
    if (window.scrollY !== y) window.scrollTo(0, y)
  }, [value])
  return ref
}

function Writer({ desk, list, books, excerpts, actions, onPatch, onOpenBook, update, quotes, active, setActive }: PartProps & { active: string | null; setActive: (id: string | null) => void }) {
  const [paste, setPaste] = useState<string | null>(null)
  const [kill, setKill] = useState<Section | null>(null)
  const heads = headNumbers(desk.sections)
  const patchSec = (id: string, p: Partial<Section>) => update((d) => ({ ...d, sections: d.sections.map((s) => (s.id === id ? { ...s, ...p } : s)) }))
  const add = (after: number, level: Section['level']) => {
    const s = newSection('', level)
    update((d) => ({ ...d, sections: [...d.sections.slice(0, after + 1), s, ...d.sections.slice(after + 1)] }))
    setActive(s.id)
  }
  /** Chuyển cả mục cùng các mục con của nó. */
  const move = (i: number, dir: -1 | 1) =>
    update((d) => {
      const xs = d.sections
      const end = (k: number) => {
        let e = k + 1
        while (e < xs.length && xs[e].level > xs[k].level) e++
        return e
      }
      const block = xs.slice(i, end(i))
      if (dir === 1) {
        const n = end(i)
        if (n >= xs.length || xs[n].level < xs[i].level) return d
        const m = end(n)
        return { ...d, sections: [...xs.slice(0, i), ...xs.slice(n, m), ...block, ...xs.slice(m)] }
      }
      let j = i - 1
      while (j >= 0 && xs[j].level > xs[i].level) j--
      if (j < 0 || xs[j].level < xs[i].level) return d
      return { ...d, sections: [...xs.slice(0, j), ...block, ...xs.slice(j, i), ...xs.slice(end(i))] }
    })
  const pasteForm = paste !== null && (
    <div className="desk-paste">
      <label>
        Dán dàn ý
        <textarea rows={8} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={'1. Đặt vấn đề\n2. Cơ sở lý luận\n2.1. Khái niệm\n- ý cần nói ở mục này\n3. Kết luận'} />
      </label>
      <p className="muted small">Đề mục nhận theo số (1., 1.1.), chữ số La Mã, chữ cái a) hoặc độ thụt dòng. Dòng gạch đầu dòng thành ý của mục phía trên.</p>
      <div className="desk-row">
        <button
          disabled={!paste.trim()}
          onClick={() => {
            const xs = parseOutline(paste)
            update((d) => ({ ...d, sections: [...d.sections, ...xs] }))
            setActive(xs[0]?.id ?? null)
            setPaste(null)
          }}
        >
          Thêm {parseOutline(paste).length || ''} mục
        </button>
        <button className="secondary" onClick={() => setPaste(null)}>
          Thôi
        </button>
      </div>
    </div>
  )
  if (!desk.sections.length)
    return (
      <div className="desk-empty">
        <p>Bài chưa có dàn ý. Bắt đầu bằng một trong các cách sau:</p>
        <div className="desk-row">
          {TEMPLATES.map((t) => (
            <button key={t.name} className="secondary small-btn" onClick={() => {
              const xs = parseOutline(t.outline)
              update((d) => ({ ...d, sections: xs }))
              setActive(xs[0].id)
            }}>
              Mẫu {t.name[0].toLowerCase() + t.name.slice(1)}
            </button>
          ))}
          <button className="secondary small-btn" onClick={() => setPaste('')}>
            Dán dàn ý có sẵn
          </button>
          <button className="secondary small-btn" onClick={() => add(-1, 1)}>
            Viết từ mục trống
          </button>
        </div>
        {pasteForm}
      </div>
    )
  return (
    <div className="desk-write">
      <Abstract desk={desk} update={update} />
      <ol className="desk-secs">
        {desk.sections.map((s, i) => (
          <li key={s.id} id={`muc-${s.id}`} className={`lv${s.level}${active === s.id ? ' on' : ''}`}>
            {active === s.id ? (
              <SectionEdit
                key={s.id}
                {...{ desk, list, books, excerpts, quotes, actions, onPatch, onOpenBook, update }}
                section={s}
                head={heads[i]}
                onPatchSec={(p) => patchSec(s.id, p)}
                onClose={() => setActive(null)}
                onMove={(d) => move(i, d)}
                onAdd={() => add(i, s.level)}
                onRemove={() => (s.text.trim() || s.note ? setKill(s) : update((d) => ({ ...d, sections: d.sections.filter((x) => x.id !== s.id) })))}
              />
            ) : (
              <button type="button" className="desk-sec" onClick={() => setActive(s.id)}>
                <span className="desk-sec-head">
                  <b>
                    {heads[i]} {s.title || <i>Chưa đặt tên</i>}
                  </b>
                  <span className="muted small">
                    {num(wordCount(s.text))}
                    {s.target ? `/${num(s.target)}` : ''} từ
                  </span>
                </span>
                {(s.text.trim() || s.note) && <span className={`desk-peek${s.text.trim() ? '' : ' muted'}`}>{(s.text.trim() || s.note!).slice(0, 220)}</span>}
              </button>
            )}
          </li>
        ))}
      </ol>
      <div className="desk-row">
        <button className="secondary small-btn" onClick={() => add(desk.sections.length - 1, 1)}>
          + Thêm mục
        </button>
        <button className="secondary small-btn" onClick={() => setPaste('')}>
          Dán thêm dàn ý
        </button>
      </div>
      {pasteForm}
      {kill && (
        <ConfirmDialog
          title="Xóa mục này?"
          text={`“${kill.title || 'Chưa đặt tên'}” có ${num(wordCount(kill.text))} từ đã viết.`}
          confirmLabel="Xóa mục"
          cancelLabel="Giữ lại"
          danger
          onCancel={() => setKill(null)}
          onConfirm={() => {
            update((d) => ({ ...d, sections: d.sections.filter((x) => x.id !== kill.id) }))
            setKill(null)
          }}
        />
      )}
    </div>
  )
}

function Abstract({ desk, update }: { desk: Desk; update: PartProps['update'] }) {
  const ref = useAutoHeight(desk.abstract ?? '')
  const n = wordCount(desk.abstract ?? '')
  return (
    <details className="desk-abs">
      <summary>Tóm tắt và từ khóa{n ? ` (${n} từ)` : ''}</summary>
      <textarea ref={ref} rows={4} aria-label="Tóm tắt" value={desk.abstract ?? ''} onChange={(e) => update((d) => ({ ...d, abstract: e.target.value }))} placeholder="Tóm tắt" />
      <input aria-label="Từ khóa" value={desk.keywords ?? ''} onChange={(e) => update((d) => ({ ...d, keywords: e.target.value }))} placeholder="Từ khóa, cách nhau bằng dấu phẩy" />
    </details>
  )
}

function SectionEdit({
  desk,
  list,
  books,
  excerpts,
  quotes,
  actions,
  onPatch,
  onOpenBook,
  update,
  section: s,
  head,
  onPatchSec,
  onClose,
  onMove,
  onAdd,
  onRemove,
}: Pick<PartProps, 'desk' | 'list' | 'books' | 'excerpts' | 'quotes' | 'actions' | 'onPatch' | 'onOpenBook' | 'update'> & {
  section: Section
  head: string
  onPatchSec: (p: Partial<Section>) => void
  onClose: () => void
  onMove: (d: -1 | 1) => void
  onAdd: () => void
  onRemove: () => void
}) {
  const ref = useAutoHeight(s.text)
  const noteRef = useAutoHeight(s.note ?? '')
  const [picker, setPicker] = useState<'quote' | 'book' | null>(null)
  const [msg, setMsg] = useState('')
  const at = useRef<number | null>(null)
  const keep = () => {
    at.current = ref.current?.selectionEnd ?? null
  }
  const insert = (book: Book, make: (key: string) => string) => {
    const { key } = keyFor(desk, book)
    const token = make(key)
    const pos = Math.min(at.current ?? s.text.length, s.text.length)
    const [before, after] = [s.text.slice(0, pos), s.text.slice(pos)]
    const gap = before && !/[\s(“]$/.test(before) ? ' ' : ''
    const tail = after && !/^[\s.,;:!?)”]/.test(after) ? ' ' : ''
    const end = pos + gap.length + token.length
    update((d) => ({ ...keyFor(d, book).desk, sections: d.sections.map((x) => (x.id === s.id ? { ...x, text: before + gap + token + tail + after } : x)) }))
    if (!list.books.includes(book.id)) onPatch(list.id, { books: [...list.books, book.id] })
    at.current = end
    window.setTimeout(() => {
      ref.current?.focus({ preventScroll: true })
      ref.current?.setSelectionRange(end, end)
    }, 30)
  }
  const insertQuote = (ex: Excerpt) => {
    const b = books.get(ex.bookId)
    if (!b) return
    insert(b, (key) => quoteToken(key, ex))
    if (!ex.papers?.includes(list.id))
      actions.onSave({ ...ex, papers: [...(ex.papers ?? []), list.id] }).catch((e: Error) => setMsg(`Đã chèn, nhưng chưa gắn được trích dẫn vào bài: ${e.message}`))
  }
  const planned = (s.quotes ?? []).map((id) => excerpts.find((e) => e.id === id)).filter((e): e is Excerpt => !!e)
  const toRead = Object.entries(desk.books).flatMap(([id, x]) => (x.section === s.id && books.has(id) ? [{ b: books.get(id)!, why: x.why }] : []))
  const words = wordCount(s.text)
  return (
    <div className="desk-edit">
      <div className="desk-row desk-edit-top">
        <span className="desk-no">{head}</span>
        <input className="grow desk-h" aria-label="Tên mục" placeholder="Tên mục" value={s.title} autoFocus={!s.title} onChange={(e) => onPatchSec({ title: e.target.value })} />
        <button className="secondary small-btn" onClick={onClose}>
          Gập lại
        </button>
      </div>
      <div className="desk-row desk-tools" role="group" aria-label="Sắp xếp mục">
        <button className="icon-btn" title="Lên trên" aria-label="Chuyển mục lên trên" onClick={() => onMove(-1)}>
          ↑
        </button>
        <button className="icon-btn" title="Xuống dưới" aria-label="Chuyển mục xuống dưới" onClick={() => onMove(1)}>
          ↓
        </button>
        <button className="icon-btn txt" disabled={s.level === 1} onClick={() => onPatchSec({ level: (s.level - 1) as Section['level'] })}>
          Lên cấp
        </button>
        <button className="icon-btn txt" disabled={s.level === 3} onClick={() => onPatchSec({ level: (s.level + 1) as Section['level'] })}>
          Xuống cấp
        </button>
        <button className="icon-btn txt" onClick={onAdd}>
          Thêm mục sau
        </button>
        <button className="icon-btn txt del" onClick={onRemove}>
          Xóa mục
        </button>
      </div>
      <label className="desk-lab">
        Ý cần viết
        <textarea ref={noteRef} rows={1} value={s.note ?? ''} placeholder="Ghi cho mình, không đưa vào bản xuất" onChange={(e) => onPatchSec({ note: e.target.value || undefined })} />
      </label>
      {toRead.length > 0 && (
        <p className="desk-lab">
          Sách định dùng ở mục này:{' '}
          {toRead.map(({ b, why }, i) => (
            <span key={b.id}>
              {i ? '; ' : ''}
              <button className="linkish" onClick={() => onOpenBook(b)}>
                {b.title}
              </button>
              {why ? ` (${why})` : ''}
            </span>
          ))}
        </p>
      )}
      {planned.length > 0 && (
        <div className="desk-plan">
          <span className="desk-lab">Trích dẫn định dùng ở mục này</span>
          <ul className="desk-pick">
            {planned.map((e) => (
              <QuoteRow key={e.id} ex={e} book={books.get(e.bookId)} used={!!quoteUse(e, desk)} onPick={() => insertQuote(e)} />
            ))}
          </ul>
        </div>
      )}
      <textarea
        ref={ref}
        className="desk-text"
        aria-label="Phần viết"
        rows={8}
        value={s.text}
        placeholder="Viết ở đây. Mỗi lần xuống dòng là một đoạn; *nghiêng*, **đậm**."
        onChange={(e) => onPatchSec({ text: e.target.value })}
        onBlur={keep}
        onSelect={keep}
      />
      <div className="desk-row">
        <button className={`small-btn${picker === 'quote' ? '' : ' secondary'}`} aria-expanded={picker === 'quote'} onClick={() => setPicker(picker === 'quote' ? null : 'quote')}>
          Chèn trích dẫn
        </button>
        <button className={`small-btn${picker === 'book' ? '' : ' secondary'}`} aria-expanded={picker === 'book'} onClick={() => setPicker(picker === 'book' ? null : 'book')}>
          Dẫn một cuốn sách
        </button>
        <span className="muted small desk-count">
          {num(words)} từ, dự định{' '}
          <input type="number" min={0} step={50} aria-label="Số từ dự định cho mục" value={s.target ?? ''} onChange={(e) => onPatchSec({ target: Math.max(0, Math.round(Number(e.target.value))) || undefined })} />
        </span>
      </div>
      {msg && <p className="desk-warn">{msg}</p>}
      {picker === 'quote' && <QuotePicker quotes={quotes} excerpts={excerpts} books={books} desk={desk} onPick={insertQuote} />}
      {picker === 'book' && <BookPicker list={list} books={books} onPick={(b, page) => insert(b, (key) => citeToken(key, { page }))} />}
      {/\[@/.test(s.text) && <p className="muted small">Mã trong ngoặc vuông như [@…] sẽ đổi thành dẫn nguồn đúng kiểu khi xem thử và xuất. Có thể sửa số trang ngay trong ngoặc.</p>}
    </div>
  )
}

function QuoteRow({ ex, book, used, onPick }: { ex: Excerpt; book?: Book; used: boolean; onPick: () => void }) {
  return (
    <li>
      <div className="desk-q">
        <span className="desk-qt">“{ex.text.length > 260 ? `${ex.text.slice(0, 260)}…` : ex.text}”</span>
        <span className="muted small">
          {book ? `${book.title}${ex.page ? `, ${pageLabel(ex.page)}` : ', chưa có số trang'}` : 'Sách đã bị xóa'}
          {ex.role ? ` · ${roleLabel(ex.role)}` : ''}
          {used ? ' · đã có trong bài' : ''}
        </span>
      </div>
      <button className="secondary small-btn" disabled={!book} onClick={onPick}>
        Chèn
      </button>
    </li>
  )
}

function QuotePicker({ quotes, excerpts, books, desk, onPick }: { quotes: Excerpt[]; excerpts: Excerpt[]; books: Map<string, Book>; desk: Desk; onPick: (e: Excerpt) => void }) {
  const [q, setQ] = useState('')
  const [all, setAll] = useState(quotes.length === 0)
  const fq = foldVi(q.trim())
  const found = (all ? excerpts : quotes).filter((e) => !fq || foldVi([e.text, e.note, ...(e.topics ?? []), books.get(e.bookId)?.title].filter(Boolean).join(' ')).includes(fq))
  return (
    <div className="desk-picker">
      <div className="desk-row">
        <input className="grow" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm trong trích dẫn" aria-label="Tìm trong trích dẫn" />
        <label className="check">
          <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> Cả trích dẫn chưa gắn cho bài
        </label>
      </div>
      {found.length ? (
        <ul className="desk-pick">
          {found.slice(0, 40).map((e) => (
            <QuoteRow key={e.id} ex={e} book={books.get(e.bookId)} used={!!quoteUse(e, desk)} onPick={() => onPick(e)} />
          ))}
        </ul>
      ) : (
        <p className="muted">{q ? 'Không có trích dẫn nào khớp.' : 'Chưa có trích dẫn. Bạn lưu trích dẫn khi đọc sách hoặc ở trang sách, rồi chọn bài này ở ô “Dùng cho bài”.'}</p>
      )}
      {found.length > 40 && <p className="muted small">Còn {found.length - 40} trích dẫn, gõ thêm chữ để lọc.</p>}
    </div>
  )
}

function BookPicker({ list, books, onPick }: { list: RefList; books: Map<string, Book>; onPick: (b: Book, page?: string) => void }) {
  const [q, setQ] = useState('')
  const [page, setPage] = useState('')
  const mine = useMemo(() => list.books.map((id) => books.get(id)).filter((b): b is Book => !!b), [list.books, books])
  const fq = foldVi(q.trim())
  const hit = (b: Book) => foldVi(`${b.title} ${authors(b)} ${b.year ?? ''}`).includes(fq)
  const inList = mine.filter((b) => !fq || hit(b))
  const others = fq.length > 1 ? [...books.values()].filter((b) => !list.books.includes(b.id) && hit(b)).slice(0, 20) : []
  const row = (b: Book, extra = false) => (
    <li key={b.id}>
      <div className="desk-q">
        <span className="desk-qt">{b.title}</span>
        <span className="muted small">
          {[authors(b), b.year].filter(Boolean).join(', ') || 'Chưa có tác giả, năm'}
          {extra ? ' · chưa có trong danh mục, sẽ thêm khi dẫn' : ''}
        </span>
      </div>
      <button className="secondary small-btn" onClick={() => onPick(b, page.trim() || undefined)}>
        Dẫn
      </button>
    </li>
  )
  return (
    <div className="desk-picker">
      <div className="desk-row">
        <input className="grow" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm trong danh mục và cả thư viện" aria-label="Tìm sách để dẫn" />
        <input className="desk-page" value={page} onChange={(e) => setPage(e.target.value)} placeholder="Trang" aria-label="Số trang" />
      </div>
      <ul className="desk-pick">
        {inList.slice(0, 40).map((b) => row(b))}
        {others.map((b) => row(b, true))}
      </ul>
      {!inList.length && !others.length && <p className="muted">{fq ? 'Không thấy cuốn nào.' : 'Danh mục của bài chưa có sách. Gõ tên sách để tìm trong thư viện.'}</p>}
    </div>
  )
}

// ---------------- Sách cần đọc ----------------

function Shelf({ list, desk, books, reading, quotes, update, onStatus, onOpenBook, onRead, onPatch, onPickMore, onFind, onRefs }: PartProps) {
  const rank = (id: string) => ({ reading: 0, want: 1, none: 2, done: 3 })[reading[id]?.status ?? 'none']
  const ids = list.books.filter((id) => books.has(id)).sort((a, b) => rank(a) - rank(b))
  const done = ids.filter((id) => reading[id]?.status === 'done').length
  const heads = headNumbers(desk.sections)
  const note = (id: string, p: Partial<Desk['books'][string]>) =>
    update((d) => {
      const v = Object.fromEntries(Object.entries({ ...d.books[id], ...p }).filter(([, x]) => x))
      const next = { ...d.books, [id]: v }
      if (!Object.keys(v).length) delete next[id]
      return { ...d, books: next }
    })
  return (
    <div className="desk-part">
      <div className="desk-row">
        <button className="small-btn" onClick={() => onPickMore(list.id)}>
          + Chọn thêm sách
        </button>
        <button className="secondary small-btn" onClick={() => onFind(list)}>
          Tìm sách theo đề tài
        </button>
        <button className="secondary small-btn" onClick={() => onRefs(list.id)}>
          Mở danh mục tài liệu
        </button>
        {ids.length > 0 && (
          <span className="muted small">
            Đã đọc {done}/{ids.length} cuốn
          </span>
        )}
      </div>
      {!ids.length && <p className="muted">Bài chưa có sách. “Tìm sách theo đề tài” gợi ý sách trong thư viện theo tên bài.</p>}
      <ul className="desk-books">
        {ids.map((id) => {
          const b = books.get(id)!
          const mine = desk.books[id] ?? {}
          const i = b.holdings.findIndex((h) => h.kind === 'ebook' && !!h.fileId)
          const n = quotes.filter((e) => e.bookId === id).length
          const miss = checkBook(b, list.style).filter((x) => x.level === 'error')
          return (
            <li key={id}>
              <div className="desk-bk">
                <button className="linkish" onClick={() => onOpenBook(b)}>
                  {b.title}
                </button>
                <span className="muted small">{[authors(b), b.publisher, b.year, n && `${n} trích dẫn cho bài này`].filter(Boolean).join(' · ')}</span>
                {miss.length > 0 && <span className="refs-flag error">Thiếu {miss.map((x) => x.text).join(', ')}</span>}
              </div>
              <div className="desk-row">
                <select aria-label={`Trạng thái đọc ${b.title}`} value={reading[id]?.status ?? ''} onChange={(e) => onStatus(b, (e.target.value || null) as ReadingStatus | null)}>
                  <option value="">Chưa đánh dấu</option>
                  {READING_OPTIONS.map((o) => (
                    <option key={o.key} value={o.key}>
                      {o.label}
                    </option>
                  ))}
                </select>
                {desk.sections.length > 0 && (
                  <select aria-label={`Mục dùng ${b.title}`} value={mine.section ?? ''} onChange={(e) => note(id, { section: e.target.value })}>
                    <option value="">Dùng cho mục…</option>
                    {desk.sections.map((s, k) => (
                      <option key={s.id} value={s.id}>
                        {heads[k]} {s.title}
                      </option>
                    ))}
                  </select>
                )}
                {i >= 0 && (
                  <button className="secondary small-btn" onClick={() => onRead(b, i)}>
                    Đọc
                  </button>
                )}
                <button className="link" onClick={() => onPatch(list.id, { books: list.books.filter((x) => x !== id) })}>
                  Bỏ khỏi bài
                </button>
              </div>
              <input aria-label={`Đọc ${b.title} để làm gì`} value={mine.why ?? ''} placeholder="Đọc để làm gì, chương nào" onChange={(e) => note(id, { why: e.target.value })} />
            </li>
          )
        })}
      </ul>
    </div>
  )
}

// ---------------- Trích dẫn ----------------

function Quotes({ list, desk, books, quotes, actions, allTopics, update, onOpenBook, goSection }: PartProps & { goSection: (id: string) => void }) {
  const [show, setShow] = useState<'all' | 'free' | 'used'>('all')
  const [role, setRole] = useState('')
  const heads = headNumbers(desk.sections)
  const use = useMemo(() => new Map(quotes.map((e) => [e.id, quoteUse(e, desk)])), [quotes, desk])
  const seen = quotes
    .filter((e) => (show === 'all' || (show === 'used') === !!use.get(e.id)) && (!role || e.role === role))
    .sort((a, b) => (books.get(a.bookId)?.title ?? '').localeCompare(books.get(b.bookId)?.title ?? '', 'vi') || pageKey(a.page) - pageKey(b.page))
  const plan = (ex: Excerpt, sec: string) =>
    update((d) => ({ ...d, sections: d.sections.map((s) => {
      const rest = (s.quotes ?? []).filter((x) => x !== ex.id)
      const next = s.id === sec ? [...rest, ex.id] : rest
      return next.length === (s.quotes?.length ?? 0) && s.id !== sec ? s : { ...s, quotes: next.length ? next : undefined }
    }) }))
  if (!quotes.length)
    return <p className="muted desk-part">Chưa có trích dẫn nào gắn cho bài. Khi lưu trích dẫn từ trang sách, trình đọc hoặc “Tìm trong sách”, chọn “{list.name}” ở ô “Dùng cho bài”.</p>
  const used = quotes.filter((e) => use.get(e.id)).length
  return (
    <div className="desk-part">
      <div className="desk-row">
        {([['all', `Tất cả ${quotes.length}`], ['free', `Chưa dùng ${quotes.length - used}`], ['used', `Đã dùng ${used}`]] as const).map(([k, label]) => (
          <button key={k} className={`fmt-pill${show === k ? ' active' : ''}`} aria-pressed={show === k} onClick={() => setShow(k)}>
            {label}
          </button>
        ))}
        <select aria-label="Vai trò" value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="">Mọi vai trò</option>
          {EXCERPT_ROLES.map((r) => (
            <option key={r.key} value={r.key}>
              {r.label}
            </option>
          ))}
        </select>
      </div>
      <ul className="quote-list">
        {seen.map((e) => {
          const u = use.get(e.id)
          const at = desk.sections.findIndex((s) => s.id === u?.section)
          const sec = desk.sections.find((s) => s.quotes?.includes(e.id))
          return (
            <li key={e.id} className="desk-quote">
              <div className="desk-row">
                {u && at >= 0 ? (
                  <button className="link" onClick={() => goSection(u.section)}>
                    Đã dùng ở mục {heads[at]} {desk.sections[at].title}
                    {u.exact ? '' : ', khác chữ so với bản lưu'}
                  </button>
                ) : (
                  desk.sections.length > 0 && (
                    <label className="desk-lab">
                      Định dùng ở{' '}
                      <select value={sec?.id ?? ''} onChange={(ev) => plan(e, ev.target.value)}>
                        <option value="">Chưa xếp vào mục</option>
                        {desk.sections.map((s, i) => (
                          <option key={s.id} value={s.id}>
                            {heads[i]} {s.title}
                          </option>
                        ))}
                      </select>
                    </label>
                  )
                )}
              </div>
              <ul className="quote-list">
                <QuoteCard ex={e} book={books.get(e.bookId)} showBook allTopics={allTopics} actions={actions} onOpenBook={onOpenBook} />
              </ul>
            </li>
          )
        })}
      </ul>
      {!seen.length && <p className="muted">Không có trích dẫn nào khớp bộ lọc.</p>}
    </div>
  )
}

// ---------------- Soát và xuất ----------------

function Finish({ list, desk, books, excerpts, update, onPatch, onOpenBook, goSection, goTab }: PartProps & { goSection: (id: string) => void; goTab: (t: Tab) => void }) {
  const [all, setAll] = useState(false)
  const [msg, setMsg] = useState('')
  const [open, setOpen] = useState<number | null>(null)
  const checks = useMemo(() => checkDesk(desk, list, books, excerpts), [desk, list, books, excerpts])
  const out = useMemo(() => exportDesk({ ...desk, name: list.name }, list, books, all), [desk, list, books, all])
  const flash = (m: string) => {
    setMsg(m)
    window.setTimeout(() => setMsg((x) => (x === m ? '' : x)), 4000)
  }
  const copy = async () => {
    try {
      if ('ClipboardItem' in window)
        await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([out.html], { type: 'text/html' }), 'text/plain': new Blob([out.text], { type: 'text/plain' }) })])
      else await navigator.clipboard.writeText(out.text)
      flash('Đã chép, dán được vào Word.')
    } catch {
      flash('Trình duyệt không cho chép, bạn dùng nút tải tệp Word.')
    }
  }
  const download = (kind: 'doc' | 'txt') => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob(['\ufeff', kind === 'doc' ? deskWord({ ...desk, name: list.name }, out.html) : out.text], { type: `${kind === 'doc' ? 'application/msword' : 'text/plain'};charset=utf-8` }))
    a.download = `${foldVi(list.name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70) || 'bai-viet'}.${kind}`
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  const more = (c: (typeof checks)[number], i: number): ReactNode => {
    if (c.fix === 'add-books')
      return (
        <button className="secondary small-btn" onClick={() => onPatch(list.id, { books: [...new Set([...list.books, ...c.books!])] })}>
          Thêm vào danh mục
        </button>
      )
    if (c.section && !c.quotes)
      return (
        <button className="link" onClick={() => goSection(c.section!)}>
          Tới mục
        </button>
      )
    if (c.books || c.quotes)
      return (
        <button className="link" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
          {open === i ? 'Ẩn' : 'Xem'}
        </button>
      )
    return null
  }
  return (
    <div className="desk-part">
      <h3>Soát trước khi nộp</h3>
      {checks.length ? (
        <ul className="desk-checks">
          {checks.map((c, i) => (
            <li key={i} className={c.level}>
              <div className="desk-row">
                <span className="grow">{c.text}</span>
                {more(c, i)}
              </div>
              {open === i && (
                <ul className="desk-sub">
                  {c.books?.map((id) => (
                    <li key={id}>
                      <button className="linkish" onClick={() => onOpenBook(books.get(id)!)}>
                        {books.get(id)!.title}
                      </button>
                    </li>
                  ))}
                  {c.quotes?.map((id) => {
                    const e = excerpts.find((x) => x.id === id)
                    return e ? (
                      <li key={id}>
                        “{e.text.slice(0, 120)}
                        {e.text.length > 120 ? '…' : ''}” {inTextCite(books.get(e.bookId), e)}
                      </li>
                    ) : null
                  })}
                  {c.quotes && (
                    <li>
                      <button className="link" onClick={() => goTab('trich-dan')}>
                        Mở phần trích dẫn
                      </button>
                    </li>
                  )}
                </ul>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="refs-ok">✓ Không thấy chỗ nào cần sửa.</p>
      )}
      <h3>Xuất bài</h3>
      <div className="desk-row">
        <label className="desk-lab">
          Kiểu trích dẫn{' '}
          <select value={list.style === 'bibtex' ? 'vn' : list.style} onChange={(e) => onPatch(list.id, { style: e.target.value as RefList['style'] })}>
            {STYLES.filter((s) => s.id !== 'bibtex').map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        {(list.style === 'vn' || list.style === 'bibtex') && (
          <label className="check">
            <input type="checkbox" checked={list.numbered} onChange={(e) => onPatch(list.id, { numbered: e.target.checked })} /> Dẫn bằng số [1]
          </label>
        )}
        <label className="check">
          <input type="checkbox" checked={desk.heads} onChange={(e) => update((d) => ({ ...d, heads: e.target.checked }))} /> Đánh số đề mục
        </label>
        <label className="check">
          <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> Kèm cả sách chưa dẫn
        </label>
      </div>
      <div className="desk-row">
        <button onClick={() => download('doc')}>Tải tệp Word</button>
        <button className="secondary" onClick={() => void copy()}>
          Chép để dán vào Word
        </button>
        <button className="secondary" onClick={() => download('txt')}>
          Tải tệp chữ
        </button>
        {msg && <span className="refs-copied">{msg}</span>}
      </div>
      <h3>Xem thử</h3>
      <div className="desk-preview" dangerouslySetInnerHTML={{ __html: out.html }} />
    </div>
  )
}
