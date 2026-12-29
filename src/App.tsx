import { createElement, lazy, Suspense, useDeferredValue, useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import BookDetail from './components/BookDetail'
import CatalogTable from './components/CatalogTable'
import { MetadataFilters, SavedFilters } from './components/CatalogFilterPanel'
import { CATALOG_FILTERS, catalogFacets, catalogMatcher, writeCatalogFilters, type CatalogFilters } from './search/catalogFilters'
import './components/catalogTable.css'
import Cover from './components/Cover'
import EbookReader from './components/EbookReader'
import ImportEbooks from './components/ImportEbooks'
import ContinueReading, { ebookIndex } from './components/ContinueReading'
import ReadingBox from './components/ReadingBox'
import { forgetReading, READING_OPTIONS, readingLabel, type ReadingStatus } from './data/reading'
import { useReading } from './data/useReading'
import ShelfScan from './components/ShelfScan'
import Stats from './components/Stats'
import PersonPage from './components/PersonPage'
import SuggestPage from './components/SuggestPage'
import SeriesPage from './components/SeriesPage'
import { seriesKeyOf } from './data/series'
import ShelfPlan from './components/ShelfPlan'
import BookForm from './components/BookForm'
import { applyTaxonomy, DEFAULT_GROUPS, CATEGORY_GROUPS, categoryLabel, parseTaxonomy, type CategoryGroup } from './data/categories'
import { buildAccountFile, isValidUsername, login, LoginError, passwordProblem } from './auth/accounts'
import { forgetTexts } from './data/textStore'
import { clearConfig, forgetCatalog, fetchCatalog, fetchTaxonomy, forgetImages, loadConfig, saveConfig, type StoreConfig } from './data/githubStore'
import { Settings } from './components/Settings'
// Trò chơi: gói riêng ở repo pochacco-library-game, nhúng qua git submodule tại game/
const TopicFinder = lazy(() => import('./components/TopicFinder'))
const DeskPage = lazy(() => import('./components/DeskPage'))
const BuyCheck = lazy(() => import('./components/BuyCheck'))
const ScanBook = lazy(() => import('./components/ScanBook'))
const TextSearch = lazy(() => import('./components/TextSearch'))
const KnowledgePage = lazy(() => import('./components/KnowledgePage'))
const KnowledgeHub = lazy(() => import('./components/KnowledgePage').then((m) => ({ default: m.KnowledgeHub })))
const GamesPage = lazy(() => import('../game/src/GamesPage'))
import { ReaderSettings } from './components/ReaderSettings'
import { readConfigFile, type ReaderConfig } from './data/configStore'
import { forgetQuotesView, QuotesPage, type ExcerptActions } from './components/Quotes'
import { fetchExcerpts, saveExcerpts } from './data/excerptStore'
import { topicCounts } from './data/cite'
import type { Excerpt } from './types/excerpt'
import { QuoteToolsContext, type QuoteTools } from './data/quoteContext'
import { openAtPage } from './data/lastPage'
import { forgetLearning } from './data/learning'
import { resetRun } from './data/textQueue'
import { TextQueueChip } from './components/TextQueue'
import { googleSignOut } from './data/googleAuth'
import { forgetDesks } from './data/deskStore'
import { forgetQueries } from './data/forget'
import { buildIndex } from './search/searchIndex'
import { duplicateDraft, editionDraft } from './data/duplicate'
import RefsPage from './components/RefsPage'
import { prepareTopicFinder } from './data/topicFinderState'
import BulkEdit from './components/BulkEdit'
import BackupPanel, { downloadBackup, LAST_BACKUP_KEY } from './components/BackupPanel'
import { cacheRefLists, cachedRefLists, forgetRefLists, loadRefLists, newListId, saveRefLists, type RefList } from './data/refLists'
import { bindingLabel, type Binding } from './types/book'

const PICK_KEY = 'pochacco-library:cite-picks'
const TARGET_KEY = 'pochacco-library:cite-target'
const SNOOZE_KEY = 'pochacco-library:backup-snooze'

/** Nhãn loại bìa trên thẻ sách: chỉ hiện khi khác bìa mềm, hoặc khi cuốn có nhiều loại bìa. */
const bindingTags = (b: Book): Binding[] => {
  const all = [...new Set(b.holdings.flatMap((h) => (h.kind === 'print' && h.binding ? [h.binding] : [])))]
  return all.length > 1 ? all : all.filter((x) => x !== 'paperback')
}
import { listTexts } from './data/textStore'
import { FORMAT_OPTIONS, isDigitized, isEbookOnly, matchFormat, type FormatFilter } from './data/format'
import { ConfirmDialog } from './components/ConfirmDialog'
import { ScrollTop } from './components/ScrollTop'
import { loadPageSize, PAGE_SIZES, Pager, savePageSize, sizeLabel, type PageSize } from './components/Pager'
import { ADDED_PRESETS, addedLabel, addedMatcher, batches, dayKey, fmtDay } from './search/added'
import { loadSortPref, saveSortPref, sortBooks, SORT_OPTIONS, type SortKey } from './search/sortBooks'
import { EMPTY_ROUTE, formatRoute, historyDepth, onlyQueryChanged, parseRoute, savedScroll, writeHistory, type Route, type ScanMode, isKnowledgePage, KNOWLEDGE_SLUG, type KnowledgePageId } from './router'
import { nameToString, type Book, type EbookHolding } from './types/book'

const asset = (name: string) => `${import.meta.env.BASE_URL}assets/${name}`

/** Hình động Pochacco; người dùng tắt hiệu ứng chuyển động thì hiện hình tĩnh. */
type AnimName = 'walk' | 'read' | 'carry' | 'sleepy'
function Anim({ name, className }: { name: AnimName; className?: string }) {
  return (
    <picture className={`${className ?? ''} anim-${name}`}>
      <source srcSet={asset(`anim-${name}-still.webp`)} media="(prefers-reduced-motion: reduce)" />
      <img src={asset(`anim-${name}.webp`)} alt="" width={240} height={240} />
    </picture>
  )
}

/** Để yên vài phút không thao tác: Pochacco ngủ gật ở góc màn hình; động vào là tỉnh. */
function Napper() {
  const [nap, setNap] = useState(false)
  useEffect(() => {
    let t = 0
    const arm = () => {
      window.clearTimeout(t)
      setNap(false)
      t = window.setTimeout(() => setNap(!document.querySelector('.reader, .dialog-backdrop')), 3 * 60 * 1000)
    }
    const evs = ['pointerdown', 'keydown', 'scroll', 'wheel', 'touchstart'] as const
    evs.forEach((e) => window.addEventListener(e, arm, { passive: true }))
    arm()
    return () => {
      window.clearTimeout(t)
      evs.forEach((e) => window.removeEventListener(e, arm))
    }
  }, [])
  if (!nap) return null
  return (
    <div className="napper" role="status">
      <Anim name="sleepy" />
      <span>Pochacco ngủ gật bên trang sách rồi… zzz</span>
    </div>
  )
}

function State({ img, title, text }: { img: string; title: string; text?: string }) {
  const anim = img.match(/^anim-(walk|read|carry|sleepy)$/)?.[1] as AnimName | undefined
  return (
    <div className={anim ? 'state state-anim' : 'state'}>
      {anim ? <Anim name={anim} /> : <img src={asset(img)} alt="" />}
      <div>
        <div className="state-title">{title}</div>
        {text && <div className="muted">{text}</div>}
      </div>
    </div>
  )
}

function Login({ onLogin, onCreate }: { onLogin: (c: StoreConfig, weak: boolean) => void; onCreate: () => void }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(false)
  const [showPw, setShowPw] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  return (
    <form
      className="card"
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        setError(null)
        try {
          const cfg = await login(username, password)
          saveConfig(cfg, remember)
          onLogin(cfg, !!passwordProblem(password, username))
        } catch (err) {
          setError(err instanceof LoginError ? err.message : 'Không đăng nhập được, thử lại sau.')
        } finally {
          setBusy(false)
        }
      }}
    >
      <div className="card-head">
        <img src={asset('sticker-card.webp')} alt="" />
        <div>
          <h2>Đăng nhập</h2>
          <p className="muted">Trình báo danh để vào thư viện.</p>
        </div>
      </div>
      <label>
        Tên đăng nhập
        <input autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required />
      </label>
      <label>
        Mật khẩu
        <input type={showPw ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
      </label>
      <label className="check">
        <input type="checkbox" checked={showPw} onChange={(e) => setShowPw(e.target.checked)} />
        Hiện mật khẩu
      </label>
      <label className="check">
        <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
        Ghi nhớ trên thiết bị này
      </label>
      {error && <p className="error">{error}</p>}
      <button type="submit" disabled={busy}>
        {busy ? 'Đang mở khóa...' : 'Đăng nhập'}
      </button>
      <button type="button" className="link" onClick={onCreate}>
        Tạo tài khoản mới
      </button>
    </form>
  )
}

function CreateAccount({ onBack }: { onBack: () => void }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [password2, setPassword2] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [owner, setOwner] = useState('ngtruongthanh98')
  const [repo, setRepo] = useState('pochacco-library-data')
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<string | null>(null)

  if (result) {
    const href = URL.createObjectURL(new Blob([result], { type: 'application/json' }))
    return (
      <div className="card">
        <div className="card-head">
          <img src={asset('sticker-salute.webp')} alt="" />
          <div>
            <h2>Đã tạo tệp tài khoản</h2>
            <p className="muted">
              Tệp này chỉ chứa token đã mã hóa bằng mật khẩu, không chứa mật khẩu. Đưa tệp lên repo
              ứng dụng tại <code>public/accounts.json</code> (thay tệp cũ); sau khi trang cập nhật, đăng
              nhập bằng tài khoản mới. Bản cũ vẫn còn trong lịch sử repo, nên nếu đang đổi mật khẩu thì hãy thu
              hồi token cũ trên GitHub.
            </p>
          </div>
        </div>
        <textarea className="mono" readOnly value={result} rows={8} />
        <a className="button" href={href} download="accounts.json">
          Tải accounts.json
        </a>
        <button type="button" className="link" onClick={onBack}>
          Quay lại đăng nhập
        </button>
      </div>
    )
  }

  return (
    <form
      className="card"
      onSubmit={async (e) => {
        e.preventDefault()
        setError(null)
        if (!isValidUsername(username))
          return setError('Tên đăng nhập 3 đến 32 ký tự: chữ thường không dấu, số, dấu chấm, gạch.')
        const weak = passwordProblem(password, username)
        if (weak) return setError(weak)
        if (password !== password2) return setError('Hai lần nhập mật khẩu không khớp.')
        setBusy(true)
        try {
          const cfg = { owner: owner.trim(), repo: repo.trim(), token: token.trim() }
          await fetchCatalog(cfg) // kiểm tra token đọc được repo dữ liệu
          const file = await buildAccountFile(username, password, cfg)
          setResult(JSON.stringify(file, null, 2) + '\n')
        } catch (err) {
          setError(`Token không đọc được repo dữ liệu: ${(err as Error).message}`)
        } finally {
          setBusy(false)
        }
      }}
    >
      <div className="card-head">
        <img src={asset('sticker-card.webp')} alt="" />
        <div>
          <h2>Tạo tài khoản</h2>
          <p className="muted">
            Token GitHub chỉ cần nhập một lần ở đây. Nó được mã hóa bằng mật khẩu ngay trên trình
            duyệt, không gửi đi đâu.
          </p>
        </div>
      </div>
      <label>
        Tên đăng nhập
        <input autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required />
      </label>
      <label>
        Mật khẩu
        <input type={showPw ? 'text' : 'password'} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
      </label>
      <label>
        Nhập lại mật khẩu
        <input type={showPw ? 'text' : 'password'} autoComplete="new-password" value={password2} onChange={(e) => setPassword2(e.target.value)} required />
      </label>
      <label className="check">
        <input type="checkbox" checked={showPw} onChange={(e) => setShowPw(e.target.checked)} />
        Hiện mật khẩu
      </label>
      <div className="row">
        <label>
          Chủ repo
          <input value={owner} onChange={(e) => setOwner(e.target.value)} required />
        </label>
        <label>
          Repo dữ liệu
          <input value={repo} onChange={(e) => setRepo(e.target.value)} required />
        </label>
      </div>
      <label>
        Token GitHub (fine-grained, chỉ repo dữ liệu, quyền Contents)
        <input type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} required />
      </label>
      {error && <p className="error">{error}</p>}
      <button type="submit" disabled={busy}>
        {busy ? 'Đang kiểm tra và mã hóa...' : 'Tạo tệp tài khoản'}
      </button>
      <button type="button" className="link" onClick={onBack}>
        Đã có tài khoản? Đăng nhập
      </button>
    </form>
  )
}

function BookRow({ b, cfg, readSt, scanned = false, onOpen, index = 0, selecting = false, picked = false, onPick }: { b: Book; cfg: StoreConfig; readSt?: ReadingStatus; scanned?: boolean; onOpen: () => void; index?: number; selecting?: boolean; picked?: boolean; onPick?: () => void }) {
  const people = (b.authors ?? []).map(nameToString).join(', ')
  const print = b.holdings.find((h) => h.kind === 'print')
  const hasEbook = b.holdings.some((h) => h.kind === 'ebook')
  const ebookOnly = isEbookOnly(b)
  return (
    <li
      className={`book${picked ? ' picked' : ''}${selecting ? ' selecting' : ''}`}
      style={{ '--i': Math.min(index, 12) } as CSSProperties}
      role="button"
      tabIndex={0}
      onClick={selecting ? onPick : onOpen}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return
        e.preventDefault() // phím cách không cuộn trang
        if (selecting) onPick?.()
        else onOpen()
      }}
    >
      {(selecting || picked) && (
        <button
          type="button"
          className={`pick-box${picked ? ' on' : ''}`}
          aria-pressed={picked}
          aria-label={picked ? 'Bỏ chọn cuốn này' : 'Chọn cuốn này để trích dẫn'}
          onClick={(e) => {
            e.stopPropagation()
            onPick?.()
          }}
        >
          {picked ? '✓' : ''}
        </button>
      )}
      <Cover book={b} cfg={cfg} />
      <div className="book-body">
      <div className="title">{b.title}</div>
      <div className="meta">
        {[people, b.publisher, b.year, b.pages && `${b.pages} tr.`].filter(Boolean).join(' · ')}
      </div>
      {!!b.categories?.length && (
        <div className="cats">{b.categories.map(categoryLabel).join(" · ")}</div>
      )}
      <div className="where">
        {print?.kind === 'print' && print.location && <span className="tag">Kệ {print.location}</span>}
        {bindingTags(b).map((x) => (
          <span key={x} className="tag binding">{bindingLabel(x as Binding)}</span>
        ))}
        {ebookOnly ? <span className="tag ebook-only">Ebook only</span> : hasEbook && <span className="tag olive">Sách điện tử</span>}
        {scanned && <span className="tag scanned">Đã số hóa</span>}
        {b.status === 'lent' && <span className="tag warn">Đang cho mượn</span>}
        {b.status === 'wishlist' && <span className="tag gold">Muốn mua</span>}
        {readSt && <span className={`tag read-${readSt}`}>{readingLabel(readSt)}</span>}
      </div>
      </div>
    </li>
  )
}

const NO_TEXTS: ReadonlySet<string> = new Set()

export default function App() {
  const [cfg, setCfg] = useState<StoreConfig | null>(() => loadConfig())
  const [creating, setCreating] = useState(false)
  const [initial] = useState(() => parseRoute(window.location.hash))
  const [adding, setAdding] = useState(initial.adding)
  const [saved, setSaved] = useState<Book | null>(null)
  const [group, setGroup] = useState(initial.group)
  const [cat, setCat] = useState<string | null>(initial.cat)
  const [openId, setOpenId] = useState<string | null>(initial.openId)
  const [editing, setEditing] = useState(initial.editing)
  const [scanMode, setScanMode] = useState<ScanMode | null>(initial.scanMode)
  const [scan, setScan] = useState<string | null>(initial.scan)
  const [pageTexts, setPageTexts] = useState<ReadonlySet<string>>(NO_TEXTS)
  const [pageTextsReady, setPageTextsReady] = useState(false)
  const [prefill, setPrefill] = useState<Partial<Book> | null>(null)
  const [dupFrom, setDupFrom] = useState<Book | null>(null)
  const [dupMode, setDupMode] = useState<'copy' | 'edition'>('copy')
  const [page, setPage] = useState<Route['page']>(initial.page)
  const [person, setPerson] = useState<string | null>(initial.person)
  const [series, setSeries] = useState<string | null>(initial.series)
  const [textScope, setTextScope] = useState<string | null>(initial.textScope)
  const [textQuery, setTextQuery] = useState(initial.textQuery ?? '')
  // Các cuốn đã chọn để tạo danh mục tài liệu tham khảo (giữ qua các lần mở trang)
  const [picked, setPickedState] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(PICK_KEY) ?? '[]')
    } catch {
      return []
    }
  })
  const setPicked = (fn: (xs: string[]) => string[]) =>
    setPickedState((xs) => {
      const next = fn(xs)
      localStorage.setItem(PICK_KEY, JSON.stringify(next))
      return next
    })
  const [selecting, setSelecting] = useState(false)
  // Danh mục tài liệu theo bài viết (config/reflists.json)
  const [refLists, setRefLists] = useState<RefList[]>([])
  /** Bản danh mục tài liệu lần đọc hoặc ghi gần nhất, để gộp khi máy khác cũng vừa sửa. */
  const refBase = useRef<{ sha: string | null; lists: RefList[] }>({ sha: null, lists: [] })
  const refTimer = useRef(0)
  const refQueue = useRef(Promise.resolve())
  const refPending = useRef<string | null>(null)
  const refListsRef = useRef(refLists)
  refListsRef.current = refLists
  const [refView, setRefView] = useState<string | null>(initial.refList)
  const [refReady, setRefReady] = useState<boolean | 'fail'>(false)
  /** Bài đang mở ở Bàn viết */
  const [deskView, setDeskView] = useState<string | null>(initial.desk)
  /** Nơi nhận các cuốn được chọn: 'tam' (danh sách tạm) hoặc id danh mục. */
  const [pickTarget, setPickTargetState] = useState<string>(() => localStorage.getItem(TARGET_KEY) ?? 'tam')
  const setPickTarget = (t: string) => {
    setPickTargetState(t)
    localStorage.setItem(TARGET_KEY, t)
  }
  const targetList = pickTarget !== 'tam' ? refLists.find((l) => l.id === pickTarget) : undefined
  const workingIds = targetList ? targetList.books : picked
  const [bulk, setBulk] = useState<Book[] | null>(null)
  // Nhắc tải bản sao lưu về máy mỗi tuần
  const [lastBackup, setLastBackup] = useState(() => localStorage.getItem(LAST_BACKUP_KEY))
  const [snooze, setSnooze] = useState(() => localStorage.getItem(SNOOZE_KEY))
  const [backupBusy, setBackupBusy] = useState(false)
  const [reading, setReading] = useState<number | null>(initial.reading)
  const [notice, setNotice] = useState<{ title: string; text: string; queue?: string[] } | null>(null)
  const [queue, setQueue] = useState<{ ids: string[]; total: number } | null>(null)
  const [books, setBooks] = useState<Book[]>([])
  const [error, setError] = useState<string | null>(null)
  const [offline, setOffline] = useState(false)
  const [reload, setReload] = useState(0)
  const [loading, setLoading] = useState(false)
  // Biểu mẫu sách đang có thay đổi chưa lưu: hỏi lại trước khi rời đi.
  const formDirty = useRef(false)
  const [leaving, setLeaving] = useState<{ go: () => void } | null>(null)
  const [q, setQ] = useState(initial.q)
  const [sort, setSort] = useState<SortKey | null>(initial.sort)
  const [fmt, setFmt] = useState<FormatFilter>(initial.fmt)
  const [readSt, setReadSt] = useState<ReadingStatus | null>(initial.readSt)
  const shelf = useReading(cfg)
  const [catalogFilters, setCatalogFilters] = useState<CatalogFilters>(initial.filters)
  const [table, setTable] = useState(initial.table)
  const [topic, setTopic] = useState<string | null>(initial.topic)
  const [learn, setLearn] = useState<string | null>(initial.learn)
  const [quoteBook, setQuoteBook] = useState('')
  const [quotePaper, setQuotePaper] = useState<string | null>(initial.paper)
  const [added, setAdded] = useState<string | null>(initial.added)
  const [rangeOpen, setRangeOpen] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)
  const [advOpen, setAdvOpen] = useState(() => localStorage.getItem('pochacco-library:adv-open') === '1')
  const setAdvOpenSaved = (v: boolean) => {
    setAdvOpen(v)
    try {
      localStorage.setItem('pochacco-library:adv-open', v ? '1' : '0')
    } catch {
      /* bỏ qua */
    }
  }
  const metadataCount = Object.keys(catalogFilters).length
  const advCount = Number(!!fmt) + Number(!!added) + Number(!!readSt) + metadataCount
  const clearAdvanced = () => {
    setFmt(null)
    setReadSt(null)
    setAdded(null)
    setRangeOpen(false)
    setCatalogFilters({})
  }
  const [excerpts, setExcerpts] = useState<Excerpt[]>([])
  const [exError, setExError] = useState<string | null>(null)
  const [readerCfg, setReaderCfg] = useState<ReaderConfig>({})
  const [readerSha, setReaderSha] = useState<string | null>(null)
  const [sortPref, setSortPref] = useState<SortKey>(() => loadSortPref())
  const [pageSize, setPageSize] = useState<PageSize>(() => loadPageSize())
  // Trang hiện tại gắn với bộ lọc đã tạo ra nó: đổi từ khóa, nhóm hay cách xếp thì tự về trang 1.
  const [pgState, setPgState] = useState({ pg: initial.pg, key: '' })
  const [confirmLogout, setConfirmLogout] = useState(false)
  // Phân loại tùy biến: taxVer tăng mỗi khi bộ phân loại đổi để mọi nơi render lại; taxReady = đã nạp xong cấu hình.
  const [taxVer, setTaxVer] = useState(0)
  const [taxReady, setTaxReady] = useState(false)
  const [taxSha, setTaxSha] = useState<string | null>(null)

  // --- Đồng bộ trang đang xem với địa chỉ web (nút Quay lại, chia sẻ link) ---
  const route: Route = { page, openId, editing, reading, scan: openId ? scan : null, scanMode, adding, q, group, cat, sort, fmt, filters: catalogFilters, readSt, table, topic, paper: quotePaper, added, pg: pgState.pg, refList: page === 'refs' ? refView : null, desk: page === 'desk' ? deskView : null, person: page === 'people' ? person : null, series: page === 'series' ? series : null, learn: isKnowledgePage(page) ? learn : null, textScope: page === 'texts' ? textScope : null }
  const routeHash = formatRoute(route)
  const navMode = useRef<'push' | 'replace'>('replace')
  const lastRoute = useRef(route)
  useEffect(() => {
    const cur = window.location.hash || '#/'
    if (cfg && !taxReady) return // chờ nạp phân loại để không làm mất tham số nhóm/danh mục trong địa chỉ
    if (routeHash !== cur) {
      const mode = navMode.current === 'replace' || onlyQueryChanged(lastRoute.current, route) ? 'replace' : 'push'
      writeHistory(routeHash, mode)
    }
    navMode.current = 'push'
    lastRoute.current = route
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeHash, taxReady])

  useEffect(() => {
    const onPop = () => {
      const r = parseRoute(window.location.hash)
      setPage(r.page)
      setOpenId(r.openId)
      setEditing(r.editing)
      setReading(r.reading)
      setScan(r.scan)
      setScanMode(r.scanMode)
      setAdding(r.adding)
      setQ(r.q)
      setGroup(r.group)
      setCat(r.cat)
      setSort(r.sort)
      setFmt(r.fmt)
      setCatalogFilters(r.filters)
      setReadSt(r.readSt)
      setTable(r.table)
      setAdded(r.added)
      setTopic(r.topic)
      setQuotePaper(r.paper)
      setRefView(r.refList)
      setDeskView(r.desk)
      setPerson(r.person)
      setSeries(r.series)
      setLearn(r.learn)
      setTextScope(r.textScope)
      setTextQuery(r.textQuery ?? '')
      setPgState({ pg: r.pg, key: '' })
      setQueue(null)
      const y = savedScroll() ?? 0
      requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo(0, y)))
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const doLogout = () => {
    clearConfig()
    void forgetCatalog()
    void forgetTexts()
    forgetReading()
    forgetLearning()
    forgetDesks()
    googleSignOut()
    resetRun()
    forgetRefLists()
    forgetQueries()
    forgetImages()
    setPageTexts(NO_TEXTS)
    replaceNext()
    setConfirmLogout(false)
    setCfg(null)
    setBooks([])
    setQ('')
    setOpenId(null)
    setEditing(false)
    setReading(null)
    setScanMode(null)
    setAdding(false)
    setPage('library')
    setTable(false)
    clearAdvanced()
  }

  /** Sửa danh mục tài liệu: cập nhật ngay trên màn hình, ghi lên repo sau 1,5 giây yên lặng. */
  const changeLists = (fn: (ls: RefList[]) => RefList[], message: string) => {
    const next = fn(refListsRef.current)
    refListsRef.current = next
    setRefLists(next)
    refPending.current = message
    window.clearTimeout(refTimer.current)
    refTimer.current = window.setTimeout(flushLists, 1500)
  }
  /** Ghi ngay các thay đổi danh mục tài liệu đang chờ; các lần ghi nối đuôi nhau để không tự xung đột. */
  const flushLists = () => {
    window.clearTimeout(refTimer.current)
    const message = refPending.current
    if (!cfg || message === null) return
    refPending.current = null
    refQueue.current = refQueue.current.then(async () => {
      const sent = refListsRef.current
      try {
        const saved = await saveRefLists(cfg, sent, refBase.current, message)
        refBase.current = saved
        cacheRefLists(cfg, saved.lists)
        // Có danh mục từ máy khác được gộp vào, và người dùng chưa sửa gì thêm trong lúc ghi.
        if (saved.lists !== sent && refListsRef.current === sent) setRefLists(saved.lists)
      } catch (e) {
        refPending.current ??= message
        setNotice({ title: 'Chưa lưu được danh mục tài liệu', text: (e as Error).message })
      }
    })
  }
  const flushRef = useRef(flushLists)
  flushRef.current = flushLists
  useEffect(() => {
    // Đóng tab hoặc chuyển ứng dụng trong lúc còn chờ 1,5 giây: ghi luôn.
    const onHide = () => document.visibilityState === 'hidden' && flushRef.current()
    const onLeave = (e: BeforeUnloadEvent) => {
      if (refPending.current !== null) flushRef.current()
      if (formDirty.current) e.preventDefault()
    }
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('beforeunload', onLeave)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('beforeunload', onLeave)
    }
  }, [])
  const now = () => new Date().toISOString()
  const patchList = (id: string, patch: Partial<Pick<RefList, 'books' | 'style' | 'numbered' | 'name'>>) =>
    changeLists((ls) => ls.map((l) => (l.id === id ? { ...l, ...patch, updatedAt: now() } : l)), `Danh mục tài liệu: ${refListsRef.current.find((l) => l.id === id)?.name ?? ''}`)
  const addList = (name: string, ids: string[]) => {
    const id = newListId()
    const t = now()
    changeLists((ls) => [...ls, { id, name, style: (localStorage.getItem('pochacco-library:cite-style') as RefList['style']) || 'vn', numbered: true, books: ids, createdAt: t, updatedAt: t }], `Tạo danh mục tài liệu: ${name}`)
    return id
  }
  const createList = (name: string, ids: string[]) => {
    const id = addList(name, ids)
    setPickTarget(id)
    setRefView(id)
    window.scrollTo(0, 0)
  }
  const togglePick = (id: string) => {
    if (targetList) {
      const has = targetList.books.includes(id)
      patchList(targetList.id, { books: has ? targetList.books.filter((x) => x !== id) : [...targetList.books, id] })
    } else setPicked((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id]))
  }
  const [buyMode, setBuyMode] = useState(false)
  const goTab = (pg: typeof page) => {
    forgetQuotesView()
    setQuoteBook(''); setPage(pg); setOpenId(null); setAdding(false); setScanMode(null); setEditing(false); setReading(null); window.scrollTo(0, 0)
  }
  const onLibraryMenuClick = (event: MouseEvent<HTMLElement>) => {
    if (event.defaultPrevented || !(event.target instanceof Element)) return
    const logout = event.target.closest('button[data-action="logout"]')
    if (logout) {
      setConfirmLogout(true)
      return
    }
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    const destination = event.target.closest<HTMLElement>('a[data-page]')?.dataset.page
    if (!destination) return
    if (goDestination(destination)) event.preventDefault()
  }
  /** Mở một mục trong thanh điều hướng; trả false nếu mục đó không thuộc ứng dụng. */
  const goDestination = (destination: string) => {
    if (formDirty.current) {
      setLeaving({ go: () => goDestination(destination) })
      return true
    }
    if (destination === 'people') openPerson(null)
    else if (destination === 'series') openSeries(null)
    else if (destination === 'refs') openRefs(null)
    else if (destination === 'desk') openDesk(null)
    else if (destination === 'texts') void openTexts(null)
    else if (isKnowledgePage(destination)) {
      setLearn(null)
      goTab(destination)
    }
    else if (destination === 'library' || destination === 'stats' || destination === 'quotes' ||
      destination === 'games' || destination === 'topics' || destination === 'suggest' || destination === 'shelves' || destination === 'settings') {
      goTab(destination)
    } else return false
    return true
  }

  const openDesk = (id: string | null) => {
    setDeskView(id)
    goTab('desk')
  }

  const openSeries = (key: string | null) => {
    setSeries(key)
    goTab('series')
  }

  /** Mở trang Tìm trong sách; từ một cuốn thì chỉ tìm trong cuốn đó. */
  const openTexts = async (scope: string | null, text?: string) => {
    if (text && cfg) (await import('./components/TextSearch')).prepareTextSearch(cfg, text)
    setTextScope(scope)
    setPage('texts')
    setOpenId(null)
    setEditing(false)
    setReading(null)
    window.scrollTo(0, 0)
  }

  const openPerson = (name: string | null) => {
    setPage('people')
    setPerson(name)
    setOpenId(null)
    setAdding(false)
    setScanMode(null)
    setEditing(false)
    setReading(null)
    window.scrollTo(0, 0)
  }

  const openRefs = (view: string | null) => {
    setSelecting(false)
    setOpenId(null)
    setAdding(false)
    setEditing(false)
    setReading(null)
    setScanMode(null)
    if (view) setPickTarget(view)
    setRefView(view)
    setPage('refs')
    window.scrollTo(0, 0)
  }

  /** Quay về trang trước trong lịch sử nếu nó thuộc ứng dụng; nếu không (mở thẳng từ link) thì tự chuyển trang. */
  const goBack = (fallback: () => void) => {
    if (historyDepth() > 0) window.history.back()
    else fallback()
  }
  /** Lần chuyển trang kế tiếp thay thế mục lịch sử hiện tại thay vì thêm mục mới. */
  const replaceNext = () => {
    navMode.current = 'replace'
  }

  useEffect(() => {
    if (!cfg) return
    setLoading(true)
    setError(null)
    setTaxReady(false)
    // Phân loại tùy biến: lỗi hay thiếu tệp thì dùng bộ mặc định, không chặn việc xem sách.
    const tax = fetchTaxonomy(cfg)
      .then((t) => {
        const parsed = t ? parseTaxonomy(t.data) : null
        applyTaxonomy(parsed ?? DEFAULT_GROUPS)
        setTaxSha(t?.sha ?? null)
      })
      .catch(() => applyTaxonomy(DEFAULT_GROUPS))
    setExError(null)
    // Trích dẫn: lỗi không chặn việc xem sách.
    const ex = fetchExcerpts(cfg)
      .then(setExcerpts)
      .catch((e: Error) => setExError(e.message))
    const rc = readConfigFile<ReaderConfig>(cfg, 'reader')
      .then((r) => {
        setReaderCfg(r?.data ?? {})
        setReaderSha(r?.sha ?? null)
      })
      .catch(() => undefined)
    loadRefLists(cfg)
      .then((r) => {
        refBase.current = r
        setRefLists(r.lists)
        cacheRefLists(cfg, r.lists)
        setRefReady(true)
      })
      .catch(() => {
        // Mất mạng: dùng bản đã giữ trên máy; lần ghi sau sẽ gộp với bản trong kho.
        const old = cachedRefLists(cfg)
        if (old) {
          refBase.current = { sha: null, lists: old }
          setRefLists(old)
        }
        setRefReady(old ? true : 'fail')
      })
    Promise.all([fetchCatalog(cfg, (src) => setOffline(src.offline)).then(setBooks), tax, ex, rc])
      .catch((e: Error) => setError(e.message))
      .finally(() => {
        // Đọc lại nhóm/danh mục từ địa chỉ web theo bộ phân loại vừa nạp (có thể là nhóm tùy biến).
        const r = parseRoute(window.location.hash)
        setGroup(r.group)
        setCat(r.cat)
        setTaxVer((v) => v + 1)
        setTaxReady(true)
        setLoading(false)
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cfg, reload])

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const index = useMemo(() => buildIndex(books), [books, taxVer])
  const allTopics = useMemo(() => topicCounts(excerpts).map((t) => t.topic), [excerpts])
  /** Sách của trích dẫn dùng cho bài nào thì có trong danh mục tài liệu tham khảo của bài đó. */
  const addToPapers = (ex: Excerpt) => {
    const old = excerpts.find((e) => e.id === ex.id)?.papers ?? []
    for (const id of ex.papers ?? []) {
      const l = refListsRef.current.find((x) => x.id === id)
      if (l && !old.includes(id) && !l.books.includes(ex.bookId)) patchList(id, { books: [...l.books, ex.bookId] })
    }
  }
  const excerptActions: ExcerptActions = {
    onSaveMany: async (list, message) => {
      if (!cfg || !list.length) return
      await saveExcerpts(cfg, { upserts: list }, message)
      const m = new Map(list.map((e) => [e.id, e]))
      setExcerpts((prev) => prev.map((e) => m.get(e.id) ?? e))
    },
    onSave: async (ex) => {
      if (!cfg) return
      const isNew = !excerpts.some((e) => e.id === ex.id)
      const b = books.find((x) => x.id === ex.bookId)
      await saveExcerpts(cfg, { upserts: [ex] }, `${isNew ? 'Thêm' : 'Sửa'} trích dẫn: ${b?.title ?? ex.bookId}${ex.page ? `, tr. ${ex.page}` : ''}`)
      addToPapers(ex)
      setExcerpts((prev) => (isNew ? [...prev, ex] : prev.map((e) => (e.id === ex.id ? ex : e))))
    },
    onDelete: async (ex) => {
      if (!cfg) return
      const b = books.find((x) => x.id === ex.bookId)
      try {
        await saveExcerpts(cfg, { removeIds: [ex.id] }, `Xóa trích dẫn: ${b?.title ?? ex.bookId}${ex.page ? `, tr. ${ex.page}` : ''}`)
        setExcerpts((prev) => prev.filter((e) => e.id !== ex.id))
      } catch (e) {
        setNotice({ title: 'Không xóa được trích dẫn', text: (e as Error).message })
      }
    },
  }
  const openTopic = (t: string | null, book = '') => {
    forgetQuotesView()
    setQuoteBook(book)
    if (book) setQuotePaper(null)
    setPage('quotes')
    setOpenId(null)
    setEditing(false)
    setTopic(t)
    window.scrollTo(0, 0)
  }
  const byId = useMemo(() => new Map(books.map((b) => [b.id, b])), [books])
  const quoteTools: QuoteTools = {
    cfg,
    papers: refLists,
    newPaper: (name) => addList(name, []),
    addBooks: (id, ids) => {
      const l = refListsRef.current.find((x) => x.id === id)
      if (l) patchList(id, { books: [...new Set([...l.books, ...ids])] })
    },
    openSource: (b, at) => {
      const go = () => {
        setPage('library')
        setOpenId(b.id)
        window.scrollTo(0, 0)
      }
      if ('scan' in at) {
        go()
        setScan(at.scan)
        return
      }
      const i = b.holdings.findIndex((h) => h.kind === 'ebook' && h.fileId === at.fileId)
      if (i < 0) return
      openAtPage(at.fileId, at.pdf)
      go()
      setReading(i)
    },
  }
  const backupDue =
    !!cfg && !loading && books.length > 0 &&
    (!lastBackup || Date.now() - new Date(lastBackup).getTime() > 7 * 86_400_000) &&
    (!snooze || Date.now() > new Date(snooze).getTime())
  const openBook = openId ? byId.get(openId) : undefined
  // Nhãn "Đã số hóa": hỏi lại khi rời bản số hóa hoặc trang Tìm chữ, để cuốn vừa làm có nhãn ngay. Không tải được thì chỉ thiếu nhãn.
  const makingText = scan !== null || page === 'texts'
  useEffect(() => {
    if (!cfg || makingText) return
    let live = true
    setPageTextsReady(false)
    listTexts(cfg).then((l) => { if (live) { setPageTexts(new Set(l.map((e) => e.fileId))); setPageTextsReady(true) } }, () => undefined)
    return () => {
      live = false
    }
  }, [cfg, makingText])
  // Rời trang sách thì thoát bản số hóa, để mở cuốn khác không vào nhầm.
  useEffect(() => {
    if (!openId) setScan(null)
  }, [openId])
  const readingHolding =
    openBook && reading !== null && openBook.holdings[reading]?.kind === 'ebook'
      ? (openBook.holdings[reading] as EbookHolding)
      : null

  useEffect(() => {
    const base = 'Pochacco Library'
    document.title = openBook ? `${openBook.title} · ${base}` : page === 'stats' ? `Thống kê · ${base}` : page === 'settings' ? `Cài đặt · ${base}` : page === 'quotes' ? `Trích dẫn · ${base}` : page === 'games' ? `Trò chơi · ${base}` : page === 'refs' ? `Tài liệu tham khảo · ${base}` : page === 'desk' ? `Bàn viết · ${base}` : page === 'people' ? `${person ?? 'Tác giả'} · ${base}` : page === 'series' ? `Bộ sách · ${base}` : page === 'suggest' ? `Gợi ý bổ sung · ${base}` : page === 'shelves' ? `Xếp kệ · ${base}` : page === 'texts' ? `Tìm trong sách · ${base}` : page === 'philosophy' ? `Triết học · ${base}` : page === 'history' ? `Lịch sử · ${base}` : page === 'culture' ? `Văn hóa · ${base}` : page === 'marxism' ? `Mác - Lênin · ${base}` : page === 'southern' ? `Nam Bộ · ${base}` : page === 'vietnam' ? `Địa lý Việt Nam · ${base}` : page === 'world' ? `Địa lý thế giới · ${base}` : page === 'politics' ? `Chính trị, quốc tế · ${base}` : page === 'ai' ? `AI và triết học công nghệ · ${base}` : page === 'hcmParty' ? `Hồ Chí Minh và Đảng Cộng sản Việt Nam · ${base}` : page === 'research' ? `Phương pháp nghiên cứu · ${base}` : page === 'language' ? `Ngôn ngữ và dịch thuật · ${base}` : page === 'religion' ? `Tôn giáo và tín ngưỡng · ${base}` : page === 'eastern' ? `Tư tưởng phương Đông · ${base}` : page === 'economics' ? `Kinh tế học · ${base}` : page === 'literature' ? `Văn học · ${base}` : page === 'aesthetics' ? `Mỹ học · ${base}` : page === 'labor' ? `Lao động, ngôn ngữ và ý thức · ${base}` : page === 'topics' ? `Chuyên trang · ${base}` : base
  }, [openBook, page, person])
  const facets = useMemo(() => catalogFacets(books), [books])
  // Gõ tìm kiếm: ô nhập phản hồi ngay, danh sách tính lại sau một nhịp.
  const dq = useDeferredValue(q)
  const searching = dq.trim().length > 0
  const matched = useMemo(() => {
    const hits = searching ? index.search(dq).map((r) => byId.get(r.id)).filter((b): b is Book => !!b) : books
    const known = metadataCount ? hits.filter(catalogMatcher(catalogFilters)) : hits
    return readSt ? known.filter((b) => shelf.books[b.id]?.status === readSt) : known
  }, [searching, dq, index, byId, books, metadataCount, catalogFilters, readSt, shelf.books])
  const readCounts = useMemo(() => {
    const n = { want: 0, reading: 0, done: 0 }
    for (const [id, e] of Object.entries(shelf.books)) if (e.status && byId.has(id)) n[e.status]++
    return n
  }, [shelf.books, byId])
  const inAllCategories = useMemo(() => {
    const ok = addedMatcher(added)
    return added || fmt ? matched.filter((b) => ok(b) && matchFormat(b, fmt, pageTexts)) : matched
  }, [matched, added, fmt, pageTexts])
  // Đếm một lượt cho mọi nhóm và mục con, thay vì duyệt lại cả thư viện cho từng mục.
  const counts = useMemo(() => {
    const groupOf = new Map(CATEGORY_GROUPS.flatMap((g, i) => g.items.map((c) => [c.id, i] as const)))
    const cats = new Map<string, number>()
    const groups = new Map<number, number>()
    for (const b of inAllCategories) {
      const mine = new Set(b.categories ?? [])
      const seen = new Set<number>()
      for (const c of mine) {
        cats.set(c, (cats.get(c) ?? 0) + 1)
        const g = groupOf.get(c)
        if (g !== undefined) seen.add(g)
      }
      for (const g of seen) groups.set(g, (groups.get(g) ?? 0) + 1)
    }
    return { cats, groups }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inAllCategories, taxVer])
  const groupCount = (g: number) => counts.groups.get(g) ?? 0
  const catCount = (id: string) => counts.cats.get(id) ?? 0
  const inCats = useMemo(() => {
    if (cat) return matched.filter((b) => b.categories?.includes(cat))
    if (group < 0) return matched
    const ids = new Set(CATEGORY_GROUPS[group]?.items.map((i) => i.id))
    return matched.filter((b) => b.categories?.some((c) => ids.has(c)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matched, cat, group, taxVer])
  const inAdded = useMemo(() => (added ? inCats.filter(addedMatcher(added)) : inCats), [inCats, added])
  const addedCount = (f: string) => inCats.filter(addedMatcher(f)).length
  const fmtCount = (k: FormatFilter) => (k ? inAdded.filter((b) => matchFormat(b, k, pageTexts)).length : inAdded.length)
  const filtered = useMemo(() => (fmt ? inAdded.filter((b) => matchFormat(b, fmt, pageTexts)) : inAdded), [inAdded, fmt, pageTexts])
  const filtering = searching || group >= 0 || advCount > 0
  // Đang tìm thì mặc định xếp theo độ phù hợp; không tìm thì theo lựa chọn đã nhớ.
  const sortKey: SortKey = sort ?? (searching ? 'phu-hop' : sortPref)
  const sorted = useMemo(() => sortBooks(filtered, sortKey === 'phu-hop' && !searching ? 'moi' : sortKey), [filtered, sortKey, searching])
  const filterParams = new URLSearchParams()
  writeCatalogFilters(filterParams, catalogFilters)
  const listKey = JSON.stringify([dq, group, cat, fmt, added, readSt, sortKey, filterParams.toString()])
  // Lần đầu (key rỗng) chấp nhận số trang từ địa chỉ web; sau đó chỉ giữ khi bộ lọc không đổi.
  const wantedPg = pgState.key === '' || pgState.key === listKey ? pgState.pg : 1
  const pages = pageSize === 0 ? 1 : Math.max(1, Math.ceil(sorted.length / pageSize))
  const curPage = Math.min(Math.max(1, wantedPg), pages)
  const startIdx = pageSize === 0 ? 0 : (curPage - 1) * pageSize
  const results = pageSize === 0 ? sorted : sorted.slice(startIdx, startIdx + pageSize)
  // Ghi lại trang đã chỉnh (vượt quá số trang, hay bộ lọc vừa đổi) để địa chỉ web khớp với màn hình.
  if (!loading && sorted.length > 0 && (curPage !== pgState.pg || pgState.key !== listKey)) {
    setPgState({ pg: curPage, key: listKey })
  }
  const goPage = (p: number) => {
    setPgState({ pg: p, key: listKey })
    window.scrollTo(0, 0)
  }

  return (
    <QuoteToolsContext.Provider value={quoteTools}>
      <header className="hero">
        <div className="hero-art" aria-hidden="true" />
        <Anim name="walk" className="hero-walker" />
        <div className="hero-inner">
          <div className="hero-text">
            <h1>
              <img className="wordmark" src={asset('wordmark.webp')} alt="Pochacco Library" width={900} height={308} />
            </h1>
            <p className="hero-sub">Thư viện sách cá nhân</p>
            {cfg && !loading && books.length > 0 && (
              <p className="hero-stats">
                <span><b>{books.length.toLocaleString('vi-VN')}</b> đầu sách</span>
                <span><b>{books.filter((b) => b.holdings.some((h) => h.kind === 'print')).length.toLocaleString('vi-VN')}</b> sách giấy</span>
                <span><b>{books.filter((b) => b.holdings.some((h) => h.kind === 'ebook')).length.toLocaleString('vi-VN')}</b> sách điện tử</span>
                {excerpts.length > 0 && <span><b>{excerpts.length.toLocaleString('vi-VN')}</b> trích dẫn</span>}
              </p>
            )}
          </div>
        </div>
      </header>
      {cfg && createElement('pochacco-nav', {
        'active-page': page,
        'library-session': '',
        onClick: onLibraryMenuClick,
      })}
      <main className={cfg && table && page === 'library' && !openId && !adding && !scanMode ? 'catalog-table-mode' : undefined}>
        {!cfg ? (
          creating ? (
            <CreateAccount onBack={() => setCreating(false)} />
          ) : (
            <Login
              onLogin={(c, weak) => {
                setCfg(c)
                if (weak)
                  setNotice({
                    title: 'Mật khẩu của bạn còn yếu',
                    text: 'Tệp tài khoản nằm trên trang công khai nên người khác có thể tải về và thử mật khẩu nhiều lần. Hãy tạo một token GitHub mới, đăng xuất, bấm "Tạo tài khoản mới" với mật khẩu dài hơn (từ 12 ký tự), rồi thu hồi token cũ.',
                  })
              }}
              onCreate={() => setCreating(true)} />
          )
        ) : queue && queue.ids.length && byId.get(queue.ids[0]) ? (
          <BookForm
            key={`queue-${queue.ids[0]}`}
            cfg={cfg}
            books={books}
            initial={byId.get(queue.ids[0])}
            onDirty={(d) => (formDirty.current = d)}
            cancelLabel="Bỏ qua cuốn này"
            banner={
              <div className="queue-bar">
                <span>
                  Bổ sung thông tin: cuốn <b>{queue.total - queue.ids.length + 1}</b>/{queue.total}
                </span>
                <button type="button" className="link" onClick={() => setQueue(null)}>
                  Dừng, làm sau
                </button>
              </div>
            }
            onCancel={() => {
              const rest = queue.ids.slice(1)
              setQueue(rest.length ? { ...queue, ids: rest } : null)
              if (!rest.length) setNotice({ title: 'Đã xem hết danh sách', text: `${queue.total} cuốn; cuốn nào bỏ qua có thể bổ sung sau ở trang Thống kê, mục Cần bổ sung.` })
              window.scrollTo(0, 0)
            }}
            onSaved={(b) => {
              setBooks((prev) => prev.map((x) => (x.id === b.id ? b : x)))
              const rest = queue.ids.slice(1)
              setQueue(rest.length ? { ...queue, ids: rest } : null)
              if (!rest.length) setNotice({ title: 'Đã bổ sung xong', text: `${queue.total} cuốn đã được xem qua.` })
              window.scrollTo(0, 0)
            }}
          />
        ) : page === 'series' && !openId && !adding ? (
          loading ? (
            <State img="anim-read" title="Pochacco đang tìm các bộ sách..." />
          ) : error && !books.length ? (
            <State img="anim-read" title="Chưa tải được danh mục bộ sách" text={error} />
          ) : (
            <SeriesPage cfg={cfg} books={books} selected={series} onSeries={openSeries} onOpen={(book) => {
              setOpenId(book.id)
              window.scrollTo(0, 0)
            }} />
          )
        ) : page === 'suggest' && !openId && !adding ? (
          loading ? (
            <State img="anim-read" title="Pochacco đang xem tủ sách..." />
          ) : (
            <SuggestPage
              cfg={cfg}
              books={books}
              onSeries={openSeries}
              onWish={(d) => {
                setPrefill(d)
                setDupFrom(null)
                setAdding(true)
                window.scrollTo(0, 0)
              }}
            />
          )
        ) : page === 'texts' && !openId && !adding ? (
          loading ? (
            <State img="anim-read" title="Pochacco đang xem tủ sách..." />
          ) : (
            <Suspense fallback={<State img="anim-read" title="Pochacco đang giở sách..." />}>
              <TextSearch
                cfg={cfg}
                books={books}
                scope={textScope}
                startQuery={textQuery}
                onStarted={() => setTextQuery('')}
                onScope={setTextScope}
                driveApiKey={readerCfg.driveApiKey}
                googleClientId={readerCfg.googleClientId}
                allTopics={allTopics}
                excerptActions={excerptActions}
                onOpenBook={(b) => {
                  setPage('library')
                  setOpenId(b.id)
                  window.scrollTo(0, 0)
                }}
                onRead={(b, i) => {
                  setPage('library')
                  setOpenId(b.id)
                  setReading(i)
                }}
                onScan={(b, nth) => {
                  setPage('library')
                  setOpenId(b.id)
                  setScan(`thu-${nth}`)
                  window.scrollTo(0, 0)
                }}
                onSettings={() => goTab('settings')}
              />
            </Suspense>
          )
        ) : page === 'shelves' && !openId && !adding ? (
          loading ? (
            <State img="anim-read" title="Pochacco đang xem tủ sách..." />
          ) : (
            <ShelfPlan
              cfg={cfg}
              books={books}
              onOpen={(b) => {
                setOpenId(b.id)
                window.scrollTo(0, 0)
              }}
            />
          )
        ) : page === 'people' && !openId ? (
          loading ? (
            <State img="anim-read" title="Pochacco đang tìm sách..." />
          ) : (
            <PersonPage
              cfg={cfg}
              books={books}
              excerpts={excerpts}
              person={person}
              onPerson={openPerson}
              onOpen={(b) => {
                setOpenId(b.id)
                window.scrollTo(0, 0)
              }}
              onCategory={(id) => {
                setPage('library'); setQ('')
                setGroup(CATEGORY_GROUPS.findIndex((g) => g.items.some((x) => x.id === id)))
                setCat(id); window.scrollTo(0, 0)
              }}
            />
          )
        ) : page === 'refs' && refView === 'tim' ? (
          loading ? (
            <State img="anim-read" title="Pochacco đang xem tủ sách..." />
          ) : (
            <Suspense fallback={<State img="anim-read" title="Pochacco đang tìm sách..." />}>
              <TopicFinder
                cfg={cfg}
                books={books}
                lists={refLists}
                onBack={(id) => {
                  setRefView(id)
                  window.scrollTo(0, 0)
                }}
                onCreate={createList}
                onAdd={(id, ids) => {
                  const l = refListsRef.current.find((x) => x.id === id)
                  if (l) patchList(id, { books: [...new Set([...l.books, ...ids])] })
                }}
                onOpenBook={(b) => {
                  setPage('library')
                  setOpenId(b.id)
                  window.scrollTo(0, 0)
                }}
              />
            </Suspense>
          )
        ) : page === 'refs' ? (
          <RefsPage
            view={refView}
            lists={refLists}
            tempIds={picked}
            byId={byId}
            onView={(v) => {
              if (v) setPickTarget(v)
              setRefView(v)
              window.scrollTo(0, 0)
            }}
            onFind={(l) => {
              prepareTopicFinder(l)
              setRefView('tim')
              window.scrollTo(0, 0)
            }}
            onCreate={createList}
            onRename={(id, name) => patchList(id, { name })}
            quoteCount={(id) => excerpts.filter((e) => e.papers?.includes(id)).length}
            onQuotes={(id) => {
              setTopic(null)
              setQuotePaper(id)
              goTab('quotes')
            }}
            onDesk={openDesk}
            onDelete={(id) => {
              changeLists((ls) => ls.filter((l) => l.id !== id), 'Xóa danh mục tài liệu')
              if (pickTarget === id) setPickTarget('tam')
              setRefView(null)
            }}
            onPatch={patchList}
            onTempChange={(ids) => setPicked(() => ids)}
            onPickMore={(v) => {
              setPickTarget(v)
              setPage('library')
              setSelecting(true)
              window.scrollTo(0, 0)
            }}
            onOpenBook={(b) => {
              setPage('library')
              setOpenId(b.id)
              window.scrollTo(0, 0)
            }}
            onEditBook={(b) => {
              setPage('library')
              setOpenId(b.id)
              setEditing(true)
              window.scrollTo(0, 0)
            }}
            onBulk={(bs) => setBulk(bs)}
          />
        ) : page === 'desk' && !openId && !adding && cfg ? (
          refReady === 'fail' ? (
            <State img="anim-sleepy" title="Không tải được danh mục bài viết" text="Kiểm tra mạng rồi tải lại trang." />
          ) : loading || !refReady ? (
            <State img="anim-read" title="Pochacco đang dọn bàn viết..." />
          ) : (
            <Suspense fallback={<State img="anim-read" title="Pochacco đang dọn bàn viết..." />}>
              <DeskPage
                cfg={cfg}
                view={deskView}
                lists={refLists}
                excerpts={excerpts}
                books={byId}
                reading={shelf.books}
                allTopics={allTopics}
                actions={excerptActions}
                onView={openDesk}
                onCreate={(name) => addList(name, [])}
                onRestore={(id, name, ids) => {
                  const t = now()
                  changeLists((ls) => [...ls, { id, name, style: 'vn', numbered: true, books: ids, createdAt: t, updatedAt: t }], `Lập lại danh mục tài liệu: ${name}`)
                }}
                onPatch={patchList}
                onStatus={(b, st) => shelf.setStatus(b.id, b.title, st)}
                onOpenBook={(b) => {
                  setPage('library')
                  setOpenId(b.id)
                  window.scrollTo(0, 0)
                }}
                onRead={(b, i) => {
                  setPage('library')
                  setOpenId(b.id)
                  setReading(i)
                }}
                onPickMore={(id) => {
                  setPickTarget(id)
                  setPage('library')
                  setSelecting(true)
                  window.scrollTo(0, 0)
                }}
                onFind={(l) => {
                  prepareTopicFinder(l)
                  openRefs('tim')
                }}
                onRefs={(id) => openRefs(id)}
              />
            </Suspense>
          )
        ) : page === 'topics' && !openId && !adding && cfg ? (
          <Suspense fallback={<State img="anim-read" title="Pochacco đang mở chuyên trang..." />}>
            <KnowledgeHub
              cfg={cfg}
              onPage={(slug) => {
                setPage((Object.keys(KNOWLEDGE_SLUG) as KnowledgePageId[]).find((x) => KNOWLEDGE_SLUG[x] === slug)!)
                setLearn(null)
                window.scrollTo(0, 0)
              }}
            />
          </Suspense>
        ) : isKnowledgePage(page) && !openId && !adding ? (
          loading ? (
            <State img="anim-read" title="Pochacco đang xem tủ sách..." />
          ) : (
            <Suspense fallback={<State img="anim-read" title="Pochacco đang mở sơ đồ..." />}>
              <KnowledgePage
                key={page}
                cfg={cfg}
                page={KNOWLEDGE_SLUG[page]}
                at={learn}
                books={books}
                excerpts={excerpts}
                onAt={setLearn}
                onPage={(slug, at) => {
                  setPage((Object.keys(KNOWLEDGE_SLUG) as KnowledgePageId[]).find((x) => KNOWLEDGE_SLUG[x] === slug)!)
                  setLearn(at)
                  window.scrollTo(0, 0)
                }}
                onRead={(b, i) => {
                  setPage('library')
                  setOpenId(b.id)
                  setReading(i)
                }}
                onOpenBook={(b) => {
                  setPage('library')
                  setOpenId(b.id)
                  window.scrollTo(0, 0)
                }}
                onSearchText={(t) => {
                  setTextQuery(t)
                  void openTexts(null, t)
                }}
              />
            </Suspense>
          )
        ) : page === 'games' ? (
          <Suspense fallback={<State img="anim-read" title="Pochacco đang dọn sân chơi..." />}>
            <GamesPage
              cfg={cfg}
              books={books}
              categoryLabel={categoryLabel}
              onOpenBook={(b) => {
                setPage('library')
                setOpenId(b.id)
                window.scrollTo(0, 0)
              }}
            />
          </Suspense>
        ) : page === 'quotes' ? (
          loading ? (
            <State img="anim-read" title="Pochacco đang gom trích dẫn..." />
          ) : exError ? (
            <State img="anim-sleepy" title="Không tải được trích dẫn" text={exError} />
          ) : (
            <QuotesPage
              key={quoteBook}
              startBook={quoteBook}
              excerpts={excerpts}
              books={byId}
              topic={topic}
              onTopic={setTopic}
              paper={quotePaper}
              onPaper={setQuotePaper}
              onFindInBooks={(t) => {
                setTextQuery(t ?? '')
                void openTexts(null, t)
              }}
              actions={excerptActions}
              onOpenBook={(b) => {
                setPage('library')
                setOpenId(b.id)
                window.scrollTo(0, 0)
              }}
            />
          )
        ) : page === 'settings' ? (
          loading ? (
            <State img="anim-read" title="Pochacco đang mở tủ sách..." />
          ) : (
            <>
            <Settings
              cfg={cfg}
              books={books}
              taxSha={taxSha}
              onSaved={(groups: CategoryGroup[], changed, sha) => {
                applyTaxonomy(groups)
                setTaxSha(sha)
                if (changed.length) {
                  const upd = new Map(changed.map((b) => [b.id, b]))
                  setBooks((prev) => prev.map((b) => upd.get(b.id) ?? b))
                }
                // Bộ lọc đang chọn có thể đã bị xóa hay đổi chỗ.
                setGroup(-1)
                setCat(null)
                setTaxVer((v) => v + 1)
              }}
            />
            <ReaderSettings
              cfg={cfg}
              books={books}
              config={readerCfg}
              sha={readerSha}
              onSaved={(c, sha) => {
                setReaderCfg(c)
                setReaderSha(sha)
              }}
            />
            <BackupPanel
              cfg={cfg}
              books={books}
              excerpts={excerpts}
              onRestored={() => {
                fetchCatalog(cfg).then(setBooks).catch(() => undefined)
                fetchExcerpts(cfg).then(setExcerpts).catch(() => undefined)
              }}
            />
            </>
          )
        ) : page === 'stats' ? (
          loading ? (
            <State img="anim-read" title="Pochacco đang đếm sách..." />
          ) : (
            <Stats
              books={books}
              pageTexts={pageTexts}
              pageTextsReady={pageTextsReady}
              research={{ cfg, excerpts, excerptsReady: !exError, refLists, refsReady: refReady === true, onQuotes: (id) => { setQuotePaper(null); openTopic(null, id) }, onRefs: openRefs }}
              onSearch={(text) => {
                setPage('library'); setGroup(-1); setCat(null); setQ(text); window.scrollTo(0, 0)
              }}
              onGroup={(i) => {
                setPage('library'); setQ(''); setGroup(i); setCat(null); window.scrollTo(0, 0)
              }}
              onCategory={(id) => {
                setPage('library'); setQ('')
                setGroup(CATEGORY_GROUPS.findIndex((g) => g.items.some((x) => x.id === id)))
                setCat(id); window.scrollTo(0, 0)
              }}
              onOpen={(b) => {
                setPage('library'); setOpenId(b.id); window.scrollTo(0, 0)
              }}
              onPerson={openPerson}
              onAdded={(f) => {
                setPage('library'); setQ(''); setGroup(-1); setCat(null); setAdded(f); window.scrollTo(0, 0)
              }}
            />
          )
        ) : openId && byId.get(openId) && editing ? (
          <BookForm
            key={`edit-${openId}-${buyMode}`}
            cfg={cfg}
            books={books}
            initial={byId.get(openId)}
            markBought={buyMode}
            onDirty={(d) => (formDirty.current = d)}
            banner={
              buyMode ? (
                <div className="dup-banner">
                  <b>Đã mua «{byId.get(openId)!.title}»</b>
                  <span>Trạng thái đã chuyển sang “Đang có”, ngày mua là hôm nay. Ghi giá mua, giá bìa, nơi mua và vị trí kệ rồi bấm Lưu.</span>
                </div>
              ) : undefined
            }
            onCancel={() => goBack(() => { setEditing(false); setBuyMode(false) })}
            onSaved={(b) => {
              setBooks((prev) => prev.map((x) => (x.id === b.id ? b : x)))
              goBack(() => { setEditing(false); setBuyMode(false) })
            }}
          />
        ) : openId && scan !== null && byId.get(openId) ? (
          <Suspense fallback={<State img="anim-read" title="Pochacco đang mở bản số hóa..." />}>
            <ScanBook
              key={openId}
              cfg={cfg}
              book={byId.get(openId)!}
              at={scan}
              allTopics={allTopics}
              excerptActions={excerptActions}
              onAt={setScan}
              onDirty={(d) => (formDirty.current = d)}
              onBack={() => goBack(() => setScan(null))}
            />
          </Suspense>
        ) : openId && byId.get(openId) ? (
          <>
            <BookDetail
              key={openId}
              readingBox={
                <ReadingBox
                  book={byId.get(openId)!}
                  entry={shelf.books[openId]}
                  canOpen={ebookIndex(byId.get(openId)!) >= 0}
                  onStatus={(st) => shelf.setStatus(openId, byId.get(openId)!.title, st)}
                  onPlace={(p) => shelf.setPlace(openId, byId.get(openId)!.title, p)}
                />
              }
              driveApiKey={readerCfg.driveApiKey}
              cfg={cfg}
              book={byId.get(openId)!}
              excerpts={excerpts}
              allTopics={allTopics}
              excerptActions={excerptActions}
              onTopic={(t) => openTopic(t)}
              onBookQuotes={() => openTopic(null, openId ?? '')}
              onSearchText={() => void openTexts(`sach:${openId}`)}
              onScan={() => { setScan(''); window.scrollTo(0, 0) }}
              books={books}
              index={index}
              onUpdated={(changed) => {
                const m = new Map(changed.map((b) => [b.id, b]))
                setBooks((prev) => prev.map((b) => m.get(b.id) ?? b))
              }}
              onDuplicate={() => {
                const src = byId.get(openId)!
                setPrefill(duplicateDraft(src))
                setDupFrom(src)
                setDupMode('copy')
                setAdding(true)
                setOpenId(null)
                setEditing(false)
                window.scrollTo(0, 0)
              }}
              picked={workingIds.includes(openId)}
              pickName={targetList?.name}
              onTogglePick={() => togglePick(openId)}
              onAddEdition={() => {
                const src = byId.get(openId)!
                setPrefill(editionDraft(src))
                setDupFrom(src)
                setDupMode('edition')
                setAdding(true)
                setOpenId(null)
                setEditing(false)
                window.scrollTo(0, 0)
              }}
              onOpen={(b) => {
                setOpenId(b.id)
                window.scrollTo(0, 0)
              }}
              onPerson={openPerson}
              onSeries={(name) => openSeries(seriesKeyOf(name))}
              onSearch={(text) => {
                setPage('library')
                setOpenId(null)
                setGroup(-1)
                setCat(null)
                setQ(text)
                window.scrollTo(0, 0)
              }}
              onRead={(h) => setReading(byId.get(openId)!.holdings.indexOf(h))}
              onCategory={(id) => {
                setPage('library')
                setOpenId(null)
                setQ('')
                setGroup(CATEGORY_GROUPS.findIndex((g) => g.items.some((i) => i.id === id)))
                setCat(id)
                window.scrollTo(0, 0)
              }}
              onBack={() => goBack(() => setOpenId(null))}
              onEdit={() => { setBuyMode(false); setEditing(true); window.scrollTo(0, 0) }}
              onBought={() => { setBuyMode(true); setEditing(true); window.scrollTo(0, 0) }}
              onDeleted={(b) => {
                setBooks((prev) => prev.filter((x) => x.id !== b.id))
                const orphan = excerpts.filter((e) => e.bookId === b.id).map((e) => e.id)
                if (orphan.length && cfg)
                  void saveExcerpts(cfg, { removeIds: orphan }, `Xóa ${orphan.length} trích dẫn của sách đã xóa: ${b.title}`)
                    .then(() => setExcerpts((prev) => prev.filter((e) => e.bookId !== b.id)))
                    .catch(() => undefined)
                replaceNext()
                setOpenId(null)
                setSaved(null)
                setNotice({ title: 'Đã xóa khỏi thư viện', text: b.title })
              }}
            />
          </>
        ) : openId && !loading && !error && books.length > 0 ? (
          <div className="card">
            <h2>Không tìm thấy cuốn này</h2>
            <p>Sách có thể đã bị xóa hoặc được gộp vào một bản ghi khác.</p>
            <div className="actions">
              <button onClick={() => { replaceNext(); setOpenId(null); setEditing(false) }}>Về danh sách</button>
            </div>
          </div>
        ) : scanMode === 'one' ? (
          <Suspense fallback={<State img="anim-read" title="Pochacco đang mở sổ..." />}>
            <BuyCheck
              cfg={cfg}
              books={books}
              index={index}
              offline={offline}
              onCancel={() => goBack(() => setScanMode(null))}
              onOpen={(b) => {
                setOpenId(b.id)
                window.scrollTo(0, 0)
              }}
              onPrefill={(d) => {
                setScanMode(null)
                setDupFrom(null)
                setPrefill(d)
                setAdding(true)
                window.scrollTo(0, 0)
              }}
            />
          </Suspense>
        ) : scanMode === 'ebooks' ? (
          <ImportEbooks
            cfg={cfg}
            books={books}
            onCancel={() => goBack(() => setScanMode(null))}
            onDone={(added, updated) => {
              const upd = new Map(updated.map((b) => [b.id, b]))
              setBooks((prev) => [...added, ...prev.map((b) => upd.get(b.id) ?? b)])
              goBack(() => setScanMode(null))
              setSaved(null)
              setNotice({
                title: 'Đã nhập sách điện tử',
                text: `${added.length} sách mới${updated.length ? `, gắn bản điện tử vào ${updated.length} sách có sẵn` : ''}.`,
                queue: added.map((b) => b.id),
              })
              window.scrollTo(0, 0)
            }}
          />
        ) : scanMode === 'shelf' ? (
          <ShelfScan
            cfg={cfg}
            books={books}
            onCancel={() => goBack(() => setScanMode(null))}
            onDone={(added, updated, shelfName) => {
              const upd = new Map(updated.map((b) => [b.id, b]))
              setBooks((prev) => [...added, ...prev.map((b) => upd.get(b.id) ?? b)])
              goBack(() => setScanMode(null))
              setSaved(null)
              setNotice({
                title: `Đã lưu kệ ${shelfName || '(chưa đặt tên)'}`,
                text: `${added.length} sách mới${updated.length ? `, chuyển ${updated.length} cuốn sang kệ này` : ''}.`,
              })
            }}
          />
        ) : adding ? (
          <BookForm
            key={dupFrom ? `dup-${dupMode}-${dupFrom.id}` : prefill ? `prefill-${prefill.isbn13}` : 'new'}
            cfg={cfg}
            books={books}
            prefill={prefill ?? undefined}
            onDirty={(d) => (formDirty.current = d)}
            banner={
              dupFrom && dupMode === 'edition' ? (
                <div className="dup-banner">
                  <b>Thêm bản bìa khác của «{dupFrom.title}»</b>
                  <span>
                    Đã giữ nhan đề, tác giả, xuất bản, phân loại và vị trí kệ; loại bìa đã đặt sẵn, anh đổi lại nếu cần. Nhập ISBN,
                    số trang và khổ sách của bản này. Hai bản sẽ hiện trong mục “Các bản khác của cuốn này”. Khi lưu, nếu app hỏi trùng sách, chọn
                    “Vẫn lưu (ấn bản khác)”.
                  </span>
                </div>
              ) : dupFrom ? (
                <div className="dup-banner">
                  <b>Nhân bản từ «{dupFrom.title}»</b>
                  <span>
                    Đã chép tác giả, xuất bản, phân loại, bộ sách, mô tả và vị trí kệ
                    {dupFrom.seriesNo !== undefined ? `; số tập tăng lên ${dupFrom.seriesNo + 1}` : ''}. Đã bỏ ISBN, số
                    trang, ảnh bìa, bản điện tử và ghi chú. Nhớ sửa nhan đề (bỏ chữ “Copy of”, thêm số tập).
                  </span>
                </div>
              ) : undefined
            }
            onCancel={() => {
              goBack(() => setAdding(false))
              setPrefill(null)
              setDupFrom(null)
            }}
            onSaved={(b) => {
              setBooks((prev) => [b, ...prev])
              replaceNext()
              setAdding(false)
              setPrefill(null)
              if (dupFrom) {
                // Mở luôn cuốn vừa tạo để có thể nhân bản tiếp cho tập sau.
                setDupFrom(null)
                setOpenId(b.id)
                window.scrollTo(0, 0)
              } else {
                setSaved(b)
                setQ('')
              }
            }}
          />
        ) : (
          <>
            {notice && (
              <div className="toast toast-anim">
                <Anim name="carry" />
                <div>
                  <div className="state-title">{notice.title}</div>
                  <div className="muted">{notice.text}</div>
                  {!!notice.queue?.length && (
                    <button
                      className="small-btn toast-action"
                      onClick={() => {
                        setQueue({ ids: notice.queue!, total: notice.queue!.length })
                        setNotice(null)
                        window.scrollTo(0, 0)
                      }}
                    >
                      Bổ sung thông tin cho {notice.queue.length} sách mới
                    </button>
                  )}
                </div>
                <button className="link" onClick={() => setNotice(null)}>
                  Đóng
                </button>
              </div>
            )}
            {saved && (
              <div className="toast toast-anim">
                <Anim name="carry" />
                <div>
                  <div className="state-title">Pochacco đã xếp sách lên kệ</div>
                  <div className="muted">{saved.title}</div>
                </div>
                <button className="link" onClick={() => setSaved(null)}>
                  Đóng
                </button>
              </div>
            )}
            {backupDue && (
              <div className="backup-nudge">
                <span>
                  {lastBackup ? `Đã ${Math.floor((Date.now() - new Date(lastBackup).getTime()) / 86_400_000)} ngày chưa tải bản sao lưu về máy.` : 'Chưa có bản sao lưu nào trên máy này.'} Nên giữ một bản ngoài GitHub phòng khi cần khôi phục.
                </span>
                <button
                  className="small-btn"
                  disabled={backupBusy}
                  onClick={() => {
                    setBackupBusy(true)
                    downloadBackup(cfg, false)
                      .then((m) => {
                        setLastBackup(m.createdAt)
                        setNotice({ title: 'Đã tải bản sao lưu', text: `${m.books} sách, ${m.excerpts} trích dẫn. Cất tệp .zip ở nơi an toàn (Google Drive, máy tính).` })
                      })
                      .catch((e: Error) => setNotice({ title: 'Chưa tải được bản sao lưu', text: e.message }))
                      .finally(() => setBackupBusy(false))
                  }}
                >
                  {backupBusy ? 'Đang nén…' : 'Tải bản sao lưu'}
                </button>
                <button
                  className="link"
                  onClick={() => {
                    const until = new Date(Date.now() + 3 * 86_400_000).toISOString()
                    localStorage.setItem(SNOOZE_KEY, until)
                    setSnooze(until)
                  }}
                >
                  Nhắc sau
                </button>
              </div>
            )}
            <div className="toolbar">
              <button className="secondary" onClick={() => { setSaved(null); setNotice(null); setScanMode('shelf') }}>
                Quét theo kệ
              </button>
              <button className="secondary" onClick={() => { setSaved(null); setNotice(null); setScanMode('one') }}>
                Kiểm tra khi mua
              </button>
              <button className="secondary" onClick={() => { setSaved(null); setNotice(null); setScanMode('ebooks') }}>
                Nhập sách điện tử
              </button>
              <button onClick={() => { setSaved(null); setNotice(null); setPrefill(null); setAdding(true) }}>+ Thêm sách</button>
              <button className={selecting ? '' : 'secondary'} onClick={() => setSelecting(!selecting)} aria-pressed={selecting}>
                {selecting ? 'Xong, thôi chọn' : 'Chọn để trích dẫn'}
              </button>
            </div>
            {selecting && (
              <p className="pick-hint">
                {targetList ? <>Đang chọn sách cho danh mục <b>«{targetList.name}»</b>. </> : null}
                Chạm vào cuốn sách để chọn hoặc bỏ chọn. Có thể tìm kiếm, đổi danh mục rồi chọn tiếp; các cuốn đã chọn vẫn được giữ.
              </p>
            )}
            <div className="search-wrap">
              <input
                ref={searchRef}
                className="search"
                type="search"
                enterKeyHint="search"
                autoFocus
                placeholder="Tìm nhan đề, tác giả, dịch giả, NXB, ISBN... (gõ không dấu cũng được)"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => e.key === 'Escape' && q && setQ('')}
              />
              {q && (
                <button
                  type="button"
                  className="search-clear"
                  aria-label="Xóa nội dung tìm kiếm"
                  onClick={() => {
                    setQ('')
                    searchRef.current?.focus()
                  }}
                >
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
                    <path d="M7 7l10 10M17 7L7 17" />
                  </svg>
                </button>
              )}
            </div>
            {books.length > 0 && (
              <button type="button" className="link text-link" onClick={() => void openTexts(null, q.trim())}>
                {q.trim() ? `Tìm “${q.trim()}” trong nội dung sách` : 'Tìm trong nội dung sách'}
              </button>
            )}
            {books.length > 0 && (
              <div className="adv">
                <div className="adv-row">
                  <button className={`adv-toggle${advOpen ? ' open' : ''}`} aria-expanded={advOpen} aria-controls="adv-panel" onClick={() => setAdvOpenSaved(!advOpen)}>
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                      <path d="M4 6h16M7 12h10M10 18h4" />
                    </svg>
                    Tìm kiếm nâng cao
                    {advCount > 0 && <span className="adv-badge">{advCount}</span>}
                    <span className="adv-chev" aria-hidden="true">▾</span>
                  </button>
                  {!advOpen && fmt && (
                    <button className="adv-chip" onClick={() => setFmt(null)} aria-label={`Bỏ lọc ${FORMAT_OPTIONS.find((o) => o.key === fmt)?.label}`}>
                      {FORMAT_OPTIONS.find((o) => o.key === fmt)?.label} ×
                    </button>
                  )}
                  {!advOpen && readSt && (
                    <button className="adv-chip" onClick={() => setReadSt(null)} aria-label={`Bỏ lọc ${readingLabel(readSt)}`}>
                      {readingLabel(readSt)} ×
                    </button>
                  )}
                  {!advOpen && added && (
                    <button className="adv-chip" onClick={() => setAdded(null)} aria-label="Bỏ lọc ngày nhập">
                      Nhập: {addedLabel(added).toLowerCase()} ×
                    </button>
                  )}
                  {!advOpen && CATALOG_FILTERS.map(({ key, label }) => {
                    const value = catalogFilters[key]
                    if (!value) return null
                    const selected = facets.get(key)?.find((option) => option.value === value)
                    return <button type="button" className="adv-chip" key={key} aria-label={`Bỏ lọc ${label.toLowerCase()}`} onClick={() => {
                      const next = { ...catalogFilters }
                      delete next[key]
                      setCatalogFilters(next)
                    }}>{selected?.label ?? value} ×</button>
                  })}
                  {!advOpen && advCount > 1 && (
                    <button className="link adv-clear" onClick={clearAdvanced}>
                      Bỏ hết
                    </button>
                  )}
                </div>
                {advOpen && (
                  <div className="adv-panel" id="adv-panel">
                    <div className="adv-sec">
                      <h4 id="adv-fmt">Dạng sách</h4>
              <div className="fmt-filter" role="group" aria-labelledby="adv-fmt">
                {[{ key: null, label: 'Mọi dạng' }, ...FORMAT_OPTIONS].map((o) => {
                  const n = fmtCount(o.key as FormatFilter)
                  return (
                    <button
                      key={o.key ?? 'all'}
                      className={`fmt-pill ${o.key === 'ebook' ? 'ebook' : ''} ${fmt === o.key ? 'active' : ''}`}
                      aria-pressed={fmt === o.key}
                      onClick={() => setFmt(o.key as FormatFilter)}
                    >
                      {o.label} <span className="n">{n.toLocaleString('vi-VN')}</span>
                    </button>
                  )
                })}
              </div>
                    </div>
                    <div className="adv-sec">
                      <h4 id="adv-read">Trạng thái đọc</h4>
                      <div className="fmt-filter" role="group" aria-labelledby="adv-read">
                        <button className={`fmt-pill ${!readSt ? 'active' : ''}`} aria-pressed={!readSt} onClick={() => setReadSt(null)}>Tất cả</button>
                        {READING_OPTIONS.map((o) => (
                          <button key={o.key} className={`fmt-pill ${readSt === o.key ? 'active' : ''}`} aria-pressed={readSt === o.key} onClick={() => setReadSt(o.key)}>
                            {o.label} <span className="n">{readCounts[o.key].toLocaleString('vi-VN')}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="adv-sec">
                      <h4 id="adv-added">Ngày nhập</h4>
              <div className="added-filter" role="group" aria-labelledby="adv-added">
                <div className="af-chips">
                <button className={`fmt-pill ${!added ? 'active' : ''}`} aria-pressed={!added} onClick={() => { setAdded(null); setRangeOpen(false) }}>
                  Mọi lúc
                </button>
                {ADDED_PRESETS.map((p) => {
                  const n = addedCount(p.key)
                  return (
                    <button key={p.key} className={`fmt-pill ${added === p.key ? 'active' : ''}`} aria-pressed={added === p.key} disabled={!n && added !== p.key} onClick={() => { setAdded(p.key); setRangeOpen(false) }}>
                      {p.label} <span className="n">{n.toLocaleString('vi-VN')}</span>
                    </button>
                  )
                })}
                <select
                  className={`af-batch ${added && /^\d{4}-\d{2}-\d{2}$/.test(added) ? 'active' : ''}`}
                  value={added && /^\d{4}-\d{2}-\d{2}$/.test(added) ? added : ''}
                  onChange={(e) => { setAdded(e.target.value || null); setRangeOpen(false) }}
                  aria-label="Chọn đợt nhập"
                >
                  <option value="">Đợt nhập…</option>
                  {batches(inCats).map((x) => (
                    <option key={x.day} value={x.day}>
                      {fmtDay(x.day)} · {x.count} cuốn
                    </option>
                  ))}
                </select>
                <button className={`fmt-pill ${added?.includes('_') ? 'active' : ''}`} aria-expanded={rangeOpen} onClick={() => setRangeOpen(!rangeOpen)}>
                  Khoảng ngày…
                </button>
                </div>
                {rangeOpen && (
                  <form
                    className="af-range"
                    onSubmit={(e) => {
                      e.preventDefault()
                      const f = new FormData(e.currentTarget)
                      const a = String(f.get('from') || '')
                      const b = String(f.get('to') || '') || dayKey(new Date())
                      if (a) setAdded(`${a}_${b}`)
                      setRangeOpen(false)
                    }}
                  >
                    <label>
                      Từ <input type="date" name="from" required max={dayKey(new Date())} defaultValue={added?.includes('_') ? added.split('_')[0] : ''} />
                    </label>
                    <label>
                      đến <input type="date" name="to" max={dayKey(new Date())} defaultValue={added?.includes('_') ? added.split('_')[1] : ''} />
                    </label>
                    <button type="submit" className="small-btn">Lọc</button>
                  </form>
                )}
                {added && filtered.length > 0 && (
                  <div className="af-bulk">
                    <span className="muted small">{addedLabel(added)}: {filtered.length.toLocaleString('vi-VN')} cuốn.</span>
                    <button
                      className="small-btn secondary"
                      onClick={() => {
                        const ids = filtered.map((b) => b.id)
                        if (targetList) patchList(targetList.id, { books: [...new Set([...targetList.books, ...ids])] })
                        else setPicked((xs) => [...new Set([...xs, ...ids])])
                        setSelecting(true)
                      }}
                    >
                      Chọn cả {filtered.length.toLocaleString('vi-VN')} cuốn
                    </button>
                  </div>
                )}
              </div>
                    </div>
                    <MetadataFilters facets={facets} filters={catalogFilters} onChange={setCatalogFilters} />
                    <SavedFilters
                      key={`${cfg.owner}/${cfg.repo}/${cfg.branch ?? 'main'}`}
                      scope={`${cfg.owner}/${cfg.repo}/${cfg.branch ?? 'main'}`}
                      active={filtering}
                      hash={formatRoute({ ...EMPTY_ROUTE, q, group, cat, fmt, added, readSt, filters: catalogFilters })}
                      onApply={(hash) => {
                        const saved = parseRoute(hash)
                        setQ(saved.q)
                        setGroup(saved.group)
                        setCat(saved.cat)
                        setFmt(saved.fmt)
                        setAdded(saved.added)
                        setCatalogFilters(saved.filters)
                        setReadSt(saved.readSt)
                        setRangeOpen(false)
                        setPgState({ pg: 1, key: '' })
                      }}
                    />
                    {advCount > 0 && (
                      <button className="link adv-clear" onClick={clearAdvanced}>
                        Bỏ hết bộ lọc nâng cao
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
            {!filtering && !selecting && curPage === 1 && books.length > 0 && (
              <ContinueReading
                cfg={cfg}
                byId={byId}
                reading={shelf.books}
                recents={shelf.recents}
                unsaved={shelf.unsaved}
                onRead={(b, i) => { setOpenId(b.id); setReading(i) }}
                onOpen={(b) => { setOpenId(b.id); window.scrollTo(0, 0) }}
                onStatus={(b, st) => shelf.setStatus(b.id, b.title, st)}
                onForget={shelf.forgetRecent}
                onAll={() => setReadSt('reading')}
              />
            )}
            <img className="divider" src={asset('sticker-divider.webp')} alt="" />
            {books.length > 0 && (
              <nav className="filter">
                <div className="tabs" role="tablist">
                  <button
                    role="tab"
                    aria-selected={group < 0}
                    className={group < 0 ? 'tab active' : 'tab'}
                    onClick={() => { setGroup(-1); setCat(null) }}
                  >
                    Tất cả
                    {inAllCategories.length > 0 && <span className="count">{inAllCategories.length}</span>}
                  </button>
                  {CATEGORY_GROUPS.map((g, i) => {
                    const n = groupCount(i)
                    return (
                      <button
                        key={g.label}
                        role="tab"
                        aria-selected={group === i}
                        className={`tab${group === i ? ' active' : ''}${n === 0 ? ' empty' : ''}`}
                        onClick={() => { setGroup(i); setCat(null) }}
                      >
                        {g.label}
                        {n > 0 && <span className="count">{n}</span>}
                      </button>
                    )
                  })}
                </div>
                {group >= 0 && (
                  <div className="subtabs">
                    <button className={cat === null ? 'subtab active' : 'subtab'} onClick={() => setCat(null)}>
                      Cả nhóm
                    </button>
                    {CATEGORY_GROUPS[group].items.map((c) => {
                      const n = catCount(c.id)
                      return (
                        <button
                          key={c.id}
                          className={`subtab${cat === c.id ? ' active' : ''}${n === 0 ? ' empty' : ''}`}
                          onClick={() => setCat(c.id)}
                        >
                          {c.label}
                          {n > 0 && <span className="count">{n}</span>}
                        </button>
                      )
                    })}
                  </div>
                )}
              </nav>
            )}
            {loading && <State img="anim-read" title="Pochacco đang lật danh mục..." />}
            {error && (
              <>
                <State img="anim-sleepy" title="Chưa tải được danh mục" text={error} />
                <div className="actions retry-row">
                  <button onClick={() => setReload((n) => n + 1)}>Thử lại</button>
                </div>
              </>
            )}
            {!loading && !error && offline && (
              <p className="offline-note" role="status">
                Không kết nối được GitHub nên đang xem bản lưu trên máy; chưa lưu thay đổi được.{' '}
                <button className="link" onClick={() => setReload((n) => n + 1)}>Tải lại</button>
              </p>
            )}
            {!loading && !error && books.length === 0 && (
              <div className="empty">
                <img src={asset('empty-shelf.webp')} alt="" />
                <div className="state-title">Kệ sách còn trống</div>
                <div className="muted">Thêm cuốn sách đầu tiên để bắt đầu biên mục.</div>
              </div>
            )}
            {!loading && !error && books.length > 0 && (
              <div className="catalog-result-tools">
                <div className="catalog-view" role="group" aria-label="Chế độ hiển thị">
                  <button type="button" aria-pressed={!table} onClick={() => setTable(false)}>Danh sách</button>
                  <button type="button" aria-pressed={table} onClick={() => setTable(true)}>Bảng</button>
                </div>
                {catalogFilters.cover === 'thieu' && sorted.length > 0 && (
                  <button
                    type="button"
                    className="small-btn"
                    title="Mở biểu mẫu từng cuốn trong danh sách này; lưu hoặc bỏ qua là sang cuốn kế tiếp"
                    onClick={() => {
                      setSaved(null)
                      setNotice(null)
                      setQueue({ ids: sorted.map((b) => b.id), total: sorted.length })
                      window.scrollTo(0, 0)
                    }}
                  >
                    Thêm bìa lần lượt ({sorted.length.toLocaleString('vi-VN')} cuốn)
                  </button>
                )}
              </div>
            )}
            {!loading && !error && books.length > 0 && filtering && sorted.length === 0 && (
              <State
                img="sticker-magnifier.webp"
                title={metadataCount ? 'Không có sách khớp bộ lọc hiện tại' : searching ? 'Chưa có cuốn này trong thư viện' : added ? `Không có sách nhập ${addedLabel(added).toLowerCase()}` : fmt === 'ebook' ? 'Không có cuốn nào chỉ có bản điện tử' : fmt === 'scanned' ? 'Chưa có cuốn nào đã số hóa ở đây' : fmt ? 'Không có sách thuộc dạng này' : 'Mục này chưa có sách'}
                text={metadataCount ? 'Thử bỏ một điều kiện hoặc chọn giá trị khác trong Tìm kiếm nâng cao.' : searching ? 'Thử gõ ít chữ hơn, hoặc tìm theo tác giả, ISBN.' : added ? 'Chọn “Mọi lúc” để xem toàn bộ.' : fmt ? 'Chọn “Mọi dạng” để xem toàn bộ.' : 'Gắn danh mục khi thêm sách để sách hiện ở đây.'}
              />
            )}
            {!loading && !error && books.length > 0 && !(filtering && sorted.length === 0) && (
              <div className="list-head">
                <p className="muted">
                  {filtering
                    ? `${sorted.length.toLocaleString('vi-VN')} kết quả`
                    : `${books.length.toLocaleString('vi-VN')} đầu sách trong thư viện`}
                </p>
                <div className="list-controls">
                <label className="sort">
                  <span>Mỗi trang</span>
                  <select
                    value={pageSize}
                    onChange={(e) => {
                      const n = Number(e.target.value) as PageSize
                      savePageSize(n)
                      setPageSize(n)
                      setPgState({ pg: 1, key: listKey })
                    }}
                  >
                    {PAGE_SIZES.map((n) => (
                      <option key={n} value={n}>
                        {sizeLabel(n)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="sort">
                  <span>Sắp xếp</span>
                  <select
                    value={sortKey}
                    onChange={(e) => {
                      const k = e.target.value as SortKey
                      if (k !== 'phu-hop') {
                        saveSortPref(k)
                        setSortPref(k)
                      }
                      // Không tìm kiếm: lựa chọn được nhớ làm mặc định nên không cần ghi vào địa chỉ web.
                      // Đang tìm kiếm: mặc định là "Phù hợp nhất", chọn khác thì ghi lại.
                      setSort(searching && k !== 'phu-hop' ? k : null)
                    }}
                  >
                    {SORT_OPTIONS.filter((o) => searching || o.key !== 'phu-hop').map((o) => (
                      <option key={o.key} value={o.key}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
                </div>
              </div>
            )}
            {table ? (
              results.length > 0 && (
                <CatalogTable
                  books={results}
                  pageTexts={pageTexts}
                  picked={selecting ? new Set(workingIds) : undefined}
                  onPick={togglePick}
                  onOpen={(book) => { setNotice(null); setOpenId(book.id); window.scrollTo(0, 0) }}
                />
              )
            ) : (
              <ul className="list">
                {results.map((b, i) => (
                  <BookRow
                    key={b.id}
                    b={b}
                    cfg={cfg}
                    readSt={shelf.books[b.id]?.status}
                    scanned={isDigitized(b, pageTexts)}
                    index={i}
                    selecting={selecting}
                    picked={workingIds.includes(b.id)}
                    onPick={() => togglePick(b.id)}
                    onOpen={() => { setNotice(null); setOpenId(b.id); window.scrollTo(0, 0) }}
                  />
                ))}
              </ul>
            )}
            {sorted.length > 0 && (
              <Pager
                page={curPage}
                pages={pages}
                from={startIdx + 1}
                to={startIdx + results.length}
                total={sorted.length}
                onPage={goPage}
              />
            )}
            {sorted.length > 0 && curPage === pages && (
              <div className="list-end">
                <Anim name="read" />
                <span>
                  {filtering
                    ? `Hết ${sorted.length.toLocaleString('vi-VN')} cuốn phù hợp.`
                    : `Đã xem hết ${books.length.toLocaleString('vi-VN')} cuốn trên kệ.`}{' '}
                  Pochacco ngồi đọc tiếp đây.
                </span>
              </div>
            )}
          </>
        )}
      </main>
      {cfg && (workingIds.length > 0 || (selecting && targetList)) && page === 'library' && !adding && !editing && reading === null && !scanMode && (
        <div className="pick-bar" role="status">
          <span>
            {targetList ? (
              <>
                «{targetList.name}»: <b>{workingIds.length}</b> cuốn
              </>
            ) : (
              <>
                Đã chọn <b>{workingIds.length}</b> cuốn
              </>
            )}
          </span>
          <button className="small-btn" onClick={() => openRefs(targetList ? targetList.id : 'tam')} disabled={!workingIds.length}>
            {targetList ? 'Xem danh mục' : 'Tạo danh mục tài liệu'}
          </button>
          <button className="link" onClick={() => setBulk(workingIds.map((id) => byId.get(id)).filter((b): b is Book => !!b))} disabled={!workingIds.length}>
            Sửa hàng loạt
          </button>
          {targetList ? (
            <button className="link" onClick={() => { setSelecting(false); setPickTarget('tam') }}>
              Xong
            </button>
          ) : (
            <button className="link" onClick={() => setPicked(() => [])}>
              Bỏ chọn
            </button>
          )}
        </div>
      )}
      {cfg && bulk && (
        <BulkEdit
          cfg={cfg}
          books={bulk}
          all={books}
          onClose={() => setBulk(null)}
          onSaved={(updated) => {
            const m = new Map(updated.map((b) => [b.id, b]))
            setBooks((prev) => prev.map((b) => m.get(b.id) ?? b))
            setBulk(null)
            setNotice({ title: 'Đã sửa hàng loạt', text: `Đã cập nhật ${updated.length} cuốn.` })
          }}
        />
      )}
      {cfg && <ScrollTop />}
      {cfg && !(page === 'texts' && !openId) && <TextQueueChip onOpen={() => void openTexts(null)} />}
      {cfg && <Napper />}
      {confirmLogout && (
        <ConfirmDialog
          title="Đăng xuất khỏi thư viện?"
          text="Bạn sẽ cần nhập lại tên đăng nhập và mật khẩu để vào lại. Dữ liệu sách vẫn an toàn trên GitHub."
          confirmLabel="Đăng xuất"
          danger
          onConfirm={doLogout}
          onCancel={() => setConfirmLogout(false)}
        />
      )}
      {leaving && (
        <ConfirmDialog
          title="Bỏ các thay đổi chưa lưu?"
          text="Thông tin vừa nhập trong biểu mẫu sẽ mất nếu rời trang này."
          confirmLabel="Bỏ thay đổi"
          cancelLabel="Ở lại sửa tiếp"
          danger
          onConfirm={() => {
            formDirty.current = false
            setLeaving(null)
            leaving.go()
          }}
          onCancel={() => setLeaving(null)}
        />
      )}
      {openBook && readingHolding && (
        <EbookReader
          book={openBook}
          holding={readingHolding}
          onClose={() => goBack(() => setReading(null))}
          resume={shelf.books[openBook.id]?.status === 'reading' ? shelf.books[openBook.id].place : undefined}
          onPlace={(p) => shelf.setPlace(openBook.id, openBook.title, p)}
          driveApiKey={readerCfg.driveApiKey}
          googleClientId={readerCfg.googleClientId}
          allTopics={allTopics}
          excerptActions={excerptActions}
          onOpenSettings={() => {
            replaceNext()
            setReading(null)
            setOpenId(null)
            setPage('settings')
          }}
        />
      )}
    </QuoteToolsContext.Provider>
  )
}
