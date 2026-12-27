import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { quoteWithCite, sameTopic } from '../data/cite'
import type { StoreConfig } from '../data/githubStore'
import { useLearning } from '../data/learning'
import { loadPerson, type WikiPerson } from '../data/wiki'
import { PAGES, pageOf, seeAlso } from '../knowledge'
import { TG_REGIONS } from '../knowledge/geoWorld'
import { sourcesOf } from '../knowledge/sources'
import { openAtPage } from '../data/lastPage'
import { layout, spanText, STEP, xOf, yearText } from '../knowledge/layout'
import { QIDS } from '../knowledge/qids'
import type { Knowledge, KnowledgeItem, Thread } from '../knowledge/types'
import { backgroundBooks, booksFor, findWork, type Hit } from '../search/knowledgeBooks'
import { foldVi } from '../search/normalizeVi'
import { nameToString, type Book } from '../types/book'
import type { Excerpt } from '../types/excerpt'
import Cover from './Cover'
import { AddToPaper, Gaps, Need, Stances } from './KnowledgeExtras'

const RegionMap = lazy(() => import('./RegionMap'))
const GeoMap = lazy(() => import('./GeoMap'))
const CountryNames = lazy(() => import('./CountryNames'))

type Props = {
  cfg: StoreConfig
  /** Chuyên trang: 'triet-hoc', 'lich-su', 'van-hoa' */
  page: Knowledge['key']
  /** null: trang chung; '<mã mục>'; 'mach/<mã mạch>'; 'on' là tự kiểm tra */
  at: string | null
  books: Book[]
  excerpts: Excerpt[]
  onAt: (at: string | null) => void
  /** Sang chuyên trang khác */
  onPage: (page: Knowledge['key'], at: string | null) => void
  onOpenBook: (b: Book) => void
  /** Mở tệp điện tử thứ `holding` của cuốn sách */
  onRead: (b: Book, holding: number) => void
  onSearchText: (text: string) => void
}

const hitCache = new WeakMap<Book[], Map<string, Hit[]>>()
const hitsOf = (k: Knowledge, item: KnowledgeItem, books: Book[]) => {
  let m = hitCache.get(books)
  if (!m) hitCache.set(books, (m = new Map()))
  let h = m.get(item.id)
  if (!h) m.set(item.id, (h = booksFor(item, books, k.group, k.also)))
  return h
}

function useWiki(id: string) {
  const [w, setW] = useState<{ id: string; v: WikiPerson | null } | null>(null)
  useEffect(() => {
    let live = true
    const qid = QIDS[id]
    if (!qid) return
    loadPerson(qid).then(
      (v) => live && setW({ id, v }),
      () => live && setW({ id, v: null }),
    )
    return () => {
      live = false
    }
  }, [id])
  return QIDS[id] ? (w?.id === id ? w.v : undefined) : null
}

function Portrait({ item, size }: { item: KnowledgeItem; size: 'lg' | 'sm' }) {
  const w = useWiki(item.id)
  const [bad, setBad] = useState(false)
  if (w?.thumb && !bad) return <img className={`kn-img ${size}`} src={w.thumb} alt={size === 'lg' ? item.name : ''} loading="lazy" onError={() => setBad(true)} />
  return (
    <span className={`kn-img kn-blank ${size}`} aria-hidden="true">
      {item.name.replace(/^(Nhà|Chùa|Văn hóa|Chủ nghĩa|Trường phái|Người|Thờ cúng|Đạo|Lễ|Ảnh hưởng) /, '').slice(0, 1)}
    </span>
  )
}

/** Trang chung của các chuyên trang. */
export function KnowledgeHub({ cfg, onPage }: Pick<Props, 'cfg' | 'onPage'>) {
  const learned = useLearning(cfg)
  return (
    <section className="card kn">
      <h2>Chuyên trang</h2>
      <p className="muted">Sơ đồ kiến thức theo từng lĩnh vực, nối thẳng với sách và trích dẫn trong thư viện của bạn.</p>
      <ul className="kn-threads kn-hub">
        {PAGES.map((k) => {
          const n = k.items.filter((i) => learned.has(`${k.key}/${i.id}`)).length
          return (
            <li key={k.key}>
              <button type="button" onClick={() => onPage(k.key, null)}>
                <b>{k.title}</b>
                <span>{k.intro}</span>
                <span className="muted small">
                  {k.items.length} mục, {k.threads.length} mạch học{n ? `, đã học ${n}` : ''}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export default function KnowledgePage(p: Props) {
  const k = pageOf(p.page)!
  const learned = useLearning(p.cfg)
  const byId = useMemo(() => new Map(k.items.map((i) => [i.id, i])), [k])
  const key = (id: string) => `${k.key}/${id}`
  const item = p.at ? byId.get(p.at) : undefined
  const thread = p.at?.startsWith('mach/') ? k.threads.find((t) => t.id === p.at!.slice(5)) : undefined
  const go = (at: string | null) => {
    p.onAt(at)
    window.scrollTo(0, 0)
  }
  const shared = { ...p, k, byId, go, has: (id: string) => learned.has(key(id)), toggle: (id: string) => learned.toggle(key(id)) }
  return (
    <section className="card kn">
      <nav className="kn-pages" aria-label="Các chuyên trang">
        {PAGES.map((x) => (
          <button type="button" key={x.key} className={`fmt-pill${x.key === k.key ? ' active' : ''}`} aria-current={x.key === k.key ? 'page' : undefined} onClick={() => (x.key === k.key ? go(null) : p.onPage(x.key, null))}>
            {x.short ?? x.title}
          </button>
        ))}
      </nav>
      {learned.failed && <p className="warn-text small">Chưa ghi được tiến độ học lên kho, máy này vẫn giữ và sẽ thử lại.</p>}
      {item ? <ItemView key={item.id} {...shared} item={item} /> : thread ? <ThreadView key={thread.id} {...shared} thread={thread} /> : p.at === 'on' ? <Review {...shared} /> : <Overview {...shared} />}
    </section>
  )
}
type Shared = Props & { k: Knowledge; byId: Map<string, KnowledgeItem>; go: (at: string | null) => void; has: (id: string) => boolean; toggle: (id: string) => void }

// ---------------- Trang chung ----------------

function Overview(s: Shared) {
  const { k, go, has, books, byId } = s
  const [q, setQ] = useState('')
  const [lane, setLane] = useState('')
  const [counts, setCounts] = useState<Map<string, number>>(new Map())
  // Đếm sách sau khi trang đã hiện, để mở trang không phải chờ.
  useEffect(() => {
    const t = window.setTimeout(() => setCounts(new Map(k.items.map((i) => [i.id, hitsOf(k, i, books).length]))), 60)
    return () => window.clearTimeout(t)
  }, [k, books])
  const done = k.items.filter((i) => has(i.id)).length
  const fq = foldVi(q.trim())
  const list = k.items.filter((i) => (!lane || i.lane === lane) && (!fq || foldVi([i.name, i.line, ...(i.people ?? []), ...(i.words ?? []), ...(i.works ?? []), ...(i.ideas ?? []).map((x) => x[0])].join(' ')).includes(fq)))
  return (
    <>
      <h2>{k.title}</h2>
      <p className="muted">{k.intro}</p>
      <p>
        {k.items.length} mục, đã học {done}.{' '}
        <button type="button" className="link" onClick={() => go('on')}>
          Tự kiểm tra
        </button>
      </p>

      {k.key === 'dat-nam-bo' && (
        <>
          <h3>Bản đồ</h3>
          <Suspense fallback={<p className="muted">Đang mở bản đồ…</p>}>
            <RegionMap counts={counts} onItem={go} />
          </Suspense>
        </>
      )}

      {(k.key === 'dia-ly-viet-nam' || k.key === 'dia-ly-the-gioi') && (
        <>
          <h3>Bản đồ</h3>
          <Suspense fallback={<p className="muted">Đang mở bản đồ…</p>}>
            <GeoMap
              key={k.key}
              page={k.key}
              counts={counts}
              onItem={(ref) => {
                const [page, id] = ref.includes('/') ? ref.split('/') : [k.key, ref]
                if (page === k.key) go(id)
                else s.onPage(page as Knowledge['key'], id)
              }}
            />
          </Suspense>
        </>
      )}

      {k.key === 'dia-ly-the-gioi' && (
        <p>
          <button type="button" className="secondary small-btn" onClick={() => go('tg-ten-nuoc')}>
            Tra nghĩa của tên các nước
          </button>
        </p>
      )}

      <h3>Học theo mạch</h3>
      <ul className="kn-threads">
        {k.threads.map((t) => {
          const n = t.steps.filter(([id]) => has(id)).length
          return (
            <li key={t.id}>
              <button type="button" onClick={() => go(`mach/${t.id}`)}>
                <b>{t.name}</b>
                <span>{t.intro}</span>
                <span className="muted small">
                  {t.steps.length} chặng{n ? `, đã học ${n}` : ''}
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      {k.spines?.map((s) => (
        <div className="kn-spine" key={s.name}>
          <h3>{s.name}</h3>
          <ol>
            {s.ids.map((id) => (
              <li key={id}>
                <button type="button" className={has(id) ? 'done' : undefined} onClick={() => go(id)}>
                  {byId.get(id)!.name}
                </button>
              </li>
            ))}
          </ol>
        </div>
      ))}

      {k.stances && <Stances k={k} onItem={go} />}

      <h3>Sơ đồ</h3>
      <TimeMap {...s} counts={counts} />

      {k.items.some((i) => i.need) && <Gaps k={k} books={books} counts={counts} onItem={go} />}

      <h3>Tra theo tên</h3>
      <div className="kn-find">
        <input className="search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={{ 'triet-hoc': 'Tên, tác phẩm, khái niệm…', 'lich-su': 'Tên, sự kiện, nhân vật…', 'van-hoa': 'Tộc người, lễ hội, phong tục…', 'mac-lenin': 'Khái niệm, tác giả, tác phẩm…', 'dat-nam-bo': 'Tỉnh, chùa, nhân vật…', 'dia-ly-viet-nam': 'Tỉnh, đảo, núi, sông…', 'dia-ly-the-gioi': 'Khu vực, đại dương, tác giả…', 'chinh-tri': 'Thuyết, hiệp định, tổ chức…', 'ai-cong-nghe': 'Khái niệm, tác giả, tác phẩm…', 'lao-dong-ngon-ngu': 'Tên, tác phẩm, khái niệm…', 'my-hoc': 'Tên, tác phẩm, khái niệm…', 'van-hoc': 'Tác giả, tác phẩm, trào lưu…', 'ho-chi-minh-va-dang': 'Tác phẩm, đại hội, nhân vật…', 'kinh-te-hoc': 'Trường phái, khái niệm, nhân vật…', 'tu-tuong-phuong-dong': 'Tên, kinh sách, khái niệm…', 'ton-giao': 'Đạo, vị thần, nhà nghiên cứu…', 'ngon-ngu-dich-thuat': 'Thứ tiếng, lý thuyết, loại hình dịch…', 'phuong-phap-nghien-cuu': 'Việc đang làm, khái niệm, cách làm…' }[k.key]} aria-label="Tìm trong chuyên trang" />
        <div className="topic-cloud" role="group" aria-label="Nhóm">
          <button type="button" className={`fmt-pill${lane ? '' : ' active'}`} onClick={() => setLane('')}>
            Tất cả
          </button>
          {k.lanes.map((l) => (
            <button type="button" key={l.id} className={`fmt-pill${lane === l.id ? ' active' : ''}`} onClick={() => setLane(lane === l.id ? '' : l.id)}>
              {l.name}
            </button>
          ))}
        </div>
      </div>
      <ul className="kn-list">
        {list.map((i) => (
          <li key={i.id}>
            <button type="button" onClick={() => go(i.id)}>
              <span className="kn-list-head">
                <b>{i.name}</b> <span className="muted small">{spanText(i)}</span>
                {has(i.id) && <span className="kn-done">đã học</span>}
              </span>
              <span className="small">{i.line}</span>
              {counts.has(i.id) && <span className="muted small">{counts.get(i.id) ? `${counts.get(i.id)} đầu sách trong tủ` : 'Chưa có sách trong tủ'}</span>}
            </button>
          </li>
        ))}
      </ul>
      {list.length === 0 && <p className="muted">Không có mục nào khớp.</p>}
      <Source />
    </>
  )
}

const Source = () => (
  <p className="muted small kn-source">
    Phần tóm tắt do Claude soạn để bắt đầu học, tên và phần lớn niên đại đã so với Wikipedia, nhưng chưa đối chiếu từng câu với sách. Khi viết bài, hãy dẫn từ sách trong tủ, không dẫn từ trang này.
  </p>
)

// ---------------- Sơ đồ thời gian ----------------

function TimeMap({ k, byId, go, has, counts }: Shared & { counts: Map<string, number> }) {
  const timed = k.ticks.length > 0
  const [width, setWidth] = useState(960)
  const L = useMemo(() => layout(k, width), [k, width])
  const [pick, setPick] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)
  // Sơ đồ theo mảng tự xếp lại theo bề ngang màn hình.
  useEffect(() => {
    const el = box.current
    if (timed || !el) return
    const fit = () => setWidth(Math.max(260, el.clientWidth))
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [timed])
  const at = useMemo(() => new Map(L.placed.map((x) => [x.item.id, x])), [L])
  const cur = pick ? byId.get(pick) : undefined
  const near = new Set(pick ? k.links.flatMap(([a, b]) => (a === pick ? [b] : b === pick ? [a] : [])) : [])
  const jump = (year: number) => box.current?.scrollTo({ left: xOf(k.ticks, year) - 20, behavior: 'smooth' })
  const eras: [string, number][] = k.key === 'triet-hoc' ? [['Cổ đại', -800], ['Trung đại', 0], ['Cận đại', 1500], ['Thế kỷ 19', 1800], ['Thế kỷ 20', 1900]] : [['Cổ đại', -3500], ['Trung đại', 900], ['Cận đại', 1600], ['1858–1945', 1850], ['Từ 1945', 1945]]
  return (
    <div className="kn-map">
      {timed && <div className="topic-cloud" role="group" aria-label="Tới thời kỳ">
        {eras.map(([n, y]) => (
          <button type="button" key={n} className="fmt-pill" onClick={() => jump(y)}>
            {n}
          </button>
        ))}
      </div>}
      <p className="muted small">Bấm một mục để thấy nó nối với những mục nào, bấm lần nữa để mở.{timed && ' Các mốc năm cách đều nhau trên hình nhưng không cách đều về thời gian.'}</p>
      <div className="kn-scroll" ref={box} tabIndex={0} role="region" aria-label={`Sơ đồ ${k.title.toLowerCase()}`}>
        <div className="kn-canvas" style={{ width: L.width, height: L.height }}>
          {k.ticks.map((t, i) => (
            <span key={t} className="kn-tick" style={{ left: 16 + i * STEP, height: L.height }}>
              {yearText(t)}
            </span>
          ))}
          {L.lanes.map((l) => (
            <div key={l.id} className={`kn-lane tone-${l.tone}`} style={{ top: l.y, height: l.h, width: L.width }}>
              <span>{l.name}</span>
            </div>
          ))}
          <svg width={L.width} height={L.height} aria-hidden="true">
            {pick &&
              k.links.map(([a, b]) => {
                if (a !== pick && b !== pick) return null
                const p = at.get(a)!
                const q = at.get(b)!
                const x1 = p.x + p.w / 2
                const x2 = q.x + q.w / 2
                const y1 = p.y + 15
                const y2 = q.y + 15
                const mid = (x1 + x2) / 2
                return <path key={`${a}-${b}`} className={a === pick ? 'out' : 'in'} d={Math.abs(y1 - y2) < 4 ? `M${x1},${y1} Q${mid},${y1 - 34} ${x2},${y2}` : `M${x1},${y1} C${mid},${y1} ${mid},${y2} ${x2},${y2}`} />
              })}
          </svg>
          {L.placed.map(({ item: i, x, y, w, span }) => (
            <button
              type="button"
              key={i.id}
              className={`kn-node tone-${k.lanes.find((l) => l.id === i.lane)!.tone}${pick === i.id ? ' on' : near.has(i.id) ? ' near' : pick ? ' dim' : ''}${has(i.id) ? ' done' : ''}`}
              style={{ left: x, top: y, width: w }}
              aria-pressed={pick === i.id}
              title={[i.name, spanText(i)].filter(Boolean).join(', ')}
              onClick={() => (pick === i.id ? go(i.id) : setPick(i.id))}
            >
              {i.name}
              {span > 6 && <i style={{ width: span }} />}
            </button>
          ))}
        </div>
      </div>
      <div className="kn-pick" aria-live="polite">
        {cur ? (
          <>
            <p>
              <b>{cur.name}</b>{spanText(cur) && <span className="muted"> ({spanText(cur)})</span>}. {cur.line}
            </p>
            <p className="small">
              {k.links.filter(([, b]) => b === cur.id).map(([a, , why]) => (
                <button type="button" className="fmt-pill" key={`i${a}`} onClick={() => setPick(a)}>
                  ← {byId.get(a)!.name}: {why}
                </button>
              ))}
              {k.links.filter(([a]) => a === cur.id).map(([, b, why]) => (
                <button type="button" className="fmt-pill" key={`o${b}`} onClick={() => setPick(b)}>
                  → {byId.get(b)!.name}: {why}
                </button>
              ))}
            </p>
            <button type="button" className="small-btn" onClick={() => go(cur.id)}>
              Mở trang{counts.get(cur.id) ? `, có ${counts.get(cur.id)} đầu sách` : ''}
            </button>
          </>
        ) : (
          <p className="muted small">Chưa chọn mục nào.</p>
        )}
      </div>
    </div>
  )
}

// ---------------- Trang một mục ----------------

function BookRow({ h, cfg, onOpen }: { h: Hit; cfg: StoreConfig; onOpen: (b: Book) => void }) {
  const b = h.book
  return (
    <li>
      <button type="button" onClick={() => onOpen(b)}>
        <Cover book={b} size="sm" cfg={cfg} />
        <span>
          <b>{b.title}</b>
          <span className="muted small">
            {[(b.authors ?? []).map(nameToString).slice(0, 3).join(', '), b.year].filter(Boolean).join(' · ')}
            {h.more.length > 0 && ` · và ${h.more.length} tập hoặc bản in khác`}
          </span>
          <span className="small">{b.holdings.some((x) => x.kind === 'print') ? 'Sách giấy' : 'Sách điện tử'}</span>
        </span>
      </button>
    </li>
  )
}

function Shelf({ title, list, ...r }: { title: string; list: Hit[]; cfg: StoreConfig; onOpen: (b: Book) => void }) {
  const [all, setAll] = useState(false)
  if (!list.length) return null
  return (
    <>
      <h4>
        {title} ({list.length})
      </h4>
      <ul className="kn-books">
        {(all ? list.slice(0, 200) : list.slice(0, 8)).map((h) => (
          <BookRow key={h.book.id} h={h} {...r} />
        ))}
      </ul>
      {list.length > 8 && (
        <button type="button" className="link" onClick={() => setAll(!all)}>
          {all ? 'Thu gọn' : `Xem ${list.length > 200 ? '200 cuốn đầu' : `cả ${list.length} cuốn`}`}
        </button>
      )}
    </>
  )
}

function ItemView({ onPage, onRead, k, item, byId, go, has, toggle, books, excerpts, cfg, onOpenBook, onSearchText }: Shared & { item: KnowledgeItem }) {
  const w = useWiki(item.id)
  const hits = useMemo(() => hitsOf(k, item, books), [k, item, books])
  const lane = k.lanes.find((l) => l.id === item.lane)!
  const base = useMemo(() => (hits.length < 5 ? backgroundBooks(lane.words, books, k.group, hits, k.also) : []), [hits, lane, books, k])
  const timed = k.ticks.length > 0
  const others = seeAlso(k.key, item.id)
  const [answer, setAnswer] = useState(false)
  const before = k.links.filter(([, b]) => b === item.id)
  const after = k.links.filter(([a]) => a === item.id)
  const works = useMemo(() => (item.works ?? []).map((t) => ({ t, book: findWork(t, books, hits) })), [item, books, hits])
  const sources = useMemo(() => sourcesOf(item.src ?? [], books), [item, books])
  const inThreads = k.threads.filter((t) => t.steps.some(([id]) => id === item.id))
  const quotes = useMemo(() => {
    const own = new Set(hits.filter((h) => h.own || h.where === 'nhan đề').flatMap((h) => [h.book.id, ...h.more.map((b) => b.id)]))
    const names = [item.name, ...(item.people ?? []), ...(item.words ?? [])]
    return excerpts.filter((e) => own.has(e.bookId) || e.topics?.some((t) => names.some((n) => sameTopic(t, n))))
  }, [excerpts, hits, item])
  const byBook = useMemo(() => new Map(books.map((b) => [b.id, b])), [books])
  const card = (id: string, why: string) => (
    <button type="button" key={id} onClick={() => go(id)}>
      <b>{byId.get(id)!.name}</b>
      <span>{why}</span>
    </button>
  )
  const list = (xs?: string[]) => <ul>{xs?.map((x) => <li key={x}>{x}</li>)}</ul>
  return (
    <article className="kn-item">
      <button type="button" className="link back" onClick={() => go(null)}>
        ← {k.short ?? k.title}
      </button>
      <header>
        <figure>
          <Portrait item={item} size="lg" />
          {w?.thumb && w.pageUrl && (
            <figcaption className="small">
              <a href={w.pageUrl} target="_blank" rel="noopener noreferrer">
                Ảnh: Wikipedia
              </a>
            </figcaption>
          )}
        </figure>
        <div>
          <h2>{item.name}</h2>
          <p className="muted">
            {[spanText(item), lane.name].filter(Boolean).join(' · ')}
          </p>
          <p className="kn-line">{item.line}</p>
          <button type="button" className={has(item.id) ? 'secondary small-btn' : 'small-btn'} aria-pressed={has(item.id)} onClick={() => toggle(item.id)}>
            {has(item.id) ? 'Đã học ✓' : 'Đánh dấu đã học'}
          </button>
        </div>
      </header>

      {item.why && (
        <section>
          <h3>Diễn tiến</h3>
          <div className="kn-flow">
            <div><h4>Vì sao</h4>{list(item.why)}</div>
            <div><h4>Diễn biến</h4>{list(item.how)}</div>
            <div><h4>Dẫn tới</h4>{list(item.then)}</div>
          </div>
        </section>
      )}
      {item.ideas && (
        <section>
          <h3>Ý chính</h3>
          <dl className="kn-ideas">
            {item.ideas.map(([t, d]) => (
              <div key={t}>
                <dt>{t}</dt>
                <dd>{d}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {k.key === 'dia-ly-the-gioi' && (item.id === 'tg-ten-nuoc' || (item.id in TG_REGIONS && item.id !== 'tg-nam-cuc')) && (
        <Suspense fallback={<p className="muted">Đang mở bảng tên nước…</p>}>
          <CountryNames region={item.id === 'tg-ten-nuoc' ? undefined : item.id} onAll={() => go('tg-ten-nuoc')} />
        </Suspense>
      )}

      {sources.length > 0 && (
        <section>
          <h3>Đọc trong tác phẩm gốc</h3>
          <ul className="kn-src">
            {sources.map((s) => (
              <li key={s.vol + s.place}>
                <b>{s.place}</b>
                <span className="muted">
                  {s.vol.replace(' - ', ', ').replace(' - ', ', ').replace('Tập', 'tập').replace('Phần', 'phần')}, tr. {s.pages}
                </span>
                {s.book && s.at >= 0 ? (
                  <button
                    type="button"
                    className="secondary small-btn"
                    onClick={() => {
                      openAtPage(s.fileId!, s.pdf)
                      onRead(s.book!, s.at)
                    }}
                  >
                    Mở đúng trang
                  </button>
                ) : s.book ? (
                  <button type="button" className="secondary small-btn" onClick={() => onOpenBook(s.book!)}>
                    Xem sách
                  </button>
                ) : (
                  <span className="muted small">Chưa có tập này trong tủ</span>
                )}
              </li>
            ))}
          </ul>
          <p className="muted small">
            Số trang lấy theo mục lục và số in của từng tập, khi dẫn nguồn nên đối chiếu lại với sách giấy.{sources.some((s) => s.shifted) && ' Riêng tập 3, 23 và 42, số ở đầu trang của tệp điện tử bị lệch so với mục lục: hãy dùng số ghi ở đây.'}
          </p>
        </section>
      )}

      <section>
        <h3>{{ 'triet-hoc': 'Tiếp nối và đối thoại', 'lich-su': 'Trước và sau', 'van-hoa': 'Nối với', 'mac-lenin': 'Từ đâu tới, dẫn tới đâu', 'dat-nam-bo': 'Nối với', 'dia-ly-viet-nam': 'Nối với', 'dia-ly-the-gioi': 'Nối với', 'chinh-tri': 'Từ đâu tới, dẫn tới đâu', 'ai-cong-nghe': 'Từ đâu tới, dẫn tới đâu', 'lao-dong-ngon-ngu': 'Tiếp nối và tranh luận', 'my-hoc': 'Tiếp nối và tranh luận', 'van-hoc': 'Tiếp nối và ảnh hưởng', 'ho-chi-minh-va-dang': 'Từ đâu tới, dẫn tới đâu', 'kinh-te-hoc': 'Tiếp nối và tranh luận', 'tu-tuong-phuong-dong': 'Tiếp nối và tranh luận', 'ton-giao': 'Nối với', 'ngon-ngu-dich-thuat': 'Nối với', 'phuong-phap-nghien-cuu': 'Nối với' }[k.key]}</h3>
        <div className="kn-ego">
          <div className="side in">{before.length ? before.map(([a, , y]) => card(a, y)) : <p className="muted small">{timed ? 'Mở đầu một nhánh trong sơ đồ' : 'Điểm bắt đầu của một nhánh'}</p>}</div>
          <div className="mid">{item.name}</div>
          <div className="side out">{after.length ? after.map(([, b, y]) => card(b, y)) : <p className="muted small">{timed ? 'Chưa có mục nối tiếp trong sơ đồ' : 'Chưa dẫn sang mục nào khác'}</p>}</div>
        </div>
      </section>

      {inThreads.length > 0 && (
        <p>
          Nằm trong mạch:{' '}
          {inThreads.map((t) => (
            <button type="button" className="fmt-pill" key={t.id} onClick={() => go(`mach/${t.id}`)}>
              {t.name}
            </button>
          ))}
        </p>
      )}

      {others.length > 0 && (
        <p>
          Xem ở chuyên trang khác:{' '}
          {others.map((o) => (
            <button type="button" className="fmt-pill" key={`${o.page.key}/${o.item.id}`} onClick={() => onPage(o.page.key, o.item.id)}>
              {o.page.title}: {o.item.name}
            </button>
          ))}
        </p>
      )}

      <section>
        <h3>Trong thư viện của bạn</h3>
        {works.length > 0 && (
          <>
            <h4>Tác phẩm nên biết</h4>
            <ul className="kn-works">
              {works.map(({ t, book }) => (
                <li key={t}>
                  {book ? (
                    <button type="button" className="linkish" onClick={() => onOpenBook(book)}>
                      {t}
                    </button>
                  ) : (
                    <>
                      {t} <span className="muted small">(chưa thấy cuốn riêng)</span>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
        <Shelf title={item.people?.some((x) => x === item.name) || k.key === 'triet-hoc' ? `Sách của ${item.name}` : 'Sách của tác giả liên quan'} list={hits.filter((h) => h.own)} cfg={cfg} onOpen={onOpenBook} />
        <Shelf title="Sách liên quan" list={hits.filter((h) => !h.own)} cfg={cfg} onOpen={onOpenBook} />
        {hits.length === 0 && <p className="muted">Chưa thấy cuốn nào có tên này trong nhan đề hoặc chủ đề.</p>}
        <Shelf title="Sách nền để đọc trước" list={base} cfg={cfg} onOpen={onOpenBook} />
        <Need item={item} books={books} />
        <AddToPaper books={[...works.flatMap((w) => (w.book ? [w.book] : [])), ...hits.map((h) => h.book)]} />
        <button type="button" className="secondary small-btn" onClick={() => onSearchText(item.words?.[0] ?? item.people?.[0] ?? item.name)}>
          Tìm trong nội dung sách
        </button>
        {['phat', 'abhidhamma', 'nam-tong-khmer'].includes(item.id) && (
          <p>
            <a href="hoc-phat/index.html">Học kỹ hơn ở mục Học Phật</a>
          </p>
        )}
      </section>

      {quotes.length > 0 && (
        <section>
          <h3>Trích dẫn bạn đã lưu ({quotes.length})</h3>
          <ul className="person-quotes">
            {quotes.slice(0, 4).map((e) => (
              <li key={e.id}>
                <blockquote>{quoteWithCite(byBook.get(e.bookId), e)}</blockquote>
              </li>
            ))}
          </ul>
        </section>
      )}

      {item.ask && (
        <section className="kn-ask">
          <h3>Tự hỏi</h3>
          <p>{item.ask[0]}</p>
          {answer ? (
            <p className="kn-answer">{item.ask[1]}</p>
          ) : (
            <button type="button" className="secondary small-btn" onClick={() => setAnswer(true)}>
              Xem gợi ý trả lời
            </button>
          )}
        </section>
      )}

      {w?.extract && (
        <section>
          <h3>Theo Wikipedia</h3>
          <p>{w.extract}</p>
          {w.pageUrl && (
            <a href={w.pageUrl} target="_blank" rel="noopener noreferrer">
              Đọc tiếp trên Wikipedia
            </a>
          )}
        </section>
      )}
      <Source />
    </article>
  )
}

// ---------------- Mạch ----------------

function ThreadView({ k, thread, byId, go, has, books }: Shared & { thread: Thread }) {
  return (
    <>
      <button type="button" className="link back" onClick={() => go(null)}>
        ← {k.short ?? k.title}
      </button>
      <h2>{thread.name}</h2>
      <p className="muted">{thread.intro}</p>
      <ol className="kn-steps">
        {thread.steps.map(([id, note]) => {
          const i = byId.get(id)!
          const n = hitsOf(k, i, books).length
          return (
            <li key={id} className={has(id) ? 'done' : undefined}>
              <button type="button" onClick={() => go(id)}>
                <Portrait item={i} size="sm" />
                <span>
                  <b>{i.name}</b> <span className="muted small">{spanText(i)}</span>
                  {has(id) && <span className="kn-done">đã học</span>}
                  <span className="kn-note">{note}</span>
                  <span className="muted small">{n ? `${n} đầu sách trong tủ` : 'Chưa có sách trong tủ'}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ol>
      <Source />
    </>
  )
}

// ---------------- Tự kiểm tra ----------------

function Review({ k, go, has }: Shared) {
  const [order] = useState(() =>
    k.items
      .filter((i) => i.ask)
      .map((i) => ({ i, r: Math.random() + (has(i.id) ? 0 : 1) }))
      .sort((a, b) => a.r - b.r)
      .map((x) => x.i),
  )
  const [n, setN] = useState(0)
  const [show, setShow] = useState(false)
  const i = order[n]
  const next = () => {
    setShow(false)
    setN(n + 1)
  }
  return (
    <div className="kn-review">
      <button type="button" className="link back" onClick={() => go(null)}>
        ← {k.short ?? k.title}
      </button>
      <h2>Tự kiểm tra</h2>
      {i ? (
        <>
          <p className="muted">
            Câu {n + 1}/{order.length}. Tự trả lời trong đầu rồi hãy xem gợi ý. Các mục đã học được hỏi trước.
          </p>
          <p className="kn-question">{i.ask![0]}</p>
          {show && <p className="kn-answer">{i.ask![1]}</p>}
          <div className="kn-actions">
            {show ? (
              <>
                <button type="button" onClick={next}>
                  Câu tiếp
                </button>
                <button type="button" className="secondary" onClick={() => go(i.id)}>
                  Xem lại {i.name}
                </button>
              </>
            ) : (
              <button type="button" onClick={() => setShow(true)}>
                Xem gợi ý
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          <p>Hết câu hỏi rồi.</p>
          <button type="button" className="secondary" onClick={() => setN(0)}>
            Làm lại từ đầu
          </button>
        </>
      )}
    </div>
  )
}
