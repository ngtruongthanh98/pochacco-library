import { isAddedFilter } from './search/added'
// Định tuyến bằng phần # của địa chỉ web (chạy được trên GitHub Pages, không cần cấu hình máy chủ).
//   #/                          danh sách; ?q=… tìm kiếm, ?nhom=… nhóm, ?loai=… danh mục, ?xep=… cách sắp xếp, ?trang=… số trang
//   #/thong-ke                  trang thống kê
//   #/tac-gia, #/tac-gia/<tên>  tác giả và nhân vật
//   #/bo-sach, #/bo-sach/<mã>  danh sách bộ sách và chi tiết
//   #/cai-dat                   trang cài đặt (tùy biến phân loại)
//   #/sach/<id>                 chi tiết sách
//   #/sach/<id>/sua             sửa sách
//   #/sach/<id>/doc/<i>         đọc bản điện tử thứ i
//   #/sach/<id>/so-hoa[/<trang>] bản số hóa sách giấy
//   #/tim-trong-sach            tìm một cụm từ trong nội dung sách; ?trong=… phạm vi
//   #/triet-hoc, #/lich-su, #/van-hoa, #/mac-lenin  chuyên trang; #/chuyen-trang là trang chung; /<mục>, /mach/<mạch>, /on (tự kiểm tra)
//   #/ban-viet, #/ban-viet/<mã bài>  bàn viết: dàn ý, phần viết, sách, trích dẫn, hạn nộp của từng bài
//   #/xep-ke                    gợi ý xếp sách lên kệ
//   #/them  #/quet  #/quet-ke  #/nhap-ebook
import { CATEGORY_GROUPS } from './data/categories'
import { isSortKey, type SortKey } from './search/sortBooks'
import { FORMAT_OPTIONS, type FormatFilter } from './data/format'
import { READING_OPTIONS, type ReadingStatus } from './data/reading'
import { CATALOG_FILTERS, readCatalogFilters, writeCatalogFilters, type CatalogFilters } from './search/catalogFilters'

export type ScanMode = 'one' | 'shelf' | 'ebooks'

export type Route = {
  page: 'library' | 'stats' | 'settings' | 'quotes' | 'games' | 'refs' | 'people' | 'suggest' | 'shelves' | 'series' | 'texts' | 'philosophy' | 'history' | 'culture' | 'marxism' | 'southern' | 'vietnam' | 'world' | 'politics' | 'ai' | 'labor' | 'aesthetics' | 'literature' | 'hcmParty' | 'economics' | 'eastern' | 'religion' | 'language' | 'research' | 'topics' | 'desk'
  openId: string | null
  editing: boolean
  reading: number | null
  /** Bản số hóa sách giấy: '' là chưa chọn trang, còn lại là mã trang hoặc 'thu-<n>' */
  scan: string | null
  scanMode: ScanMode | null
  adding: boolean
  q: string
  group: number
  cat: string | null
  sort: SortKey | null
  /** Lọc theo dạng: chỉ ebook, chỉ sách giấy, có cả hai */
  fmt: FormatFilter
  filters: CatalogFilters
  /** Lọc theo trạng thái đọc (config/reading.json) */
  readSt: ReadingStatus | null
  table: boolean
  /** Chủ đề đang xem ở trang Trích dẫn */
  topic: string | null
  /** Trích dẫn dùng cho một bài viết (id danh mục tài liệu tham khảo) */
  paper: string | null
  /** Lọc theo ngày nhập (xem search/added.ts) */
  added: string | null
  /** Trang thứ mấy của danh sách (từ 1) */
  pg: number
  /** Trang Tài liệu tham khảo: null là trang tổng, 'tam' là danh sách tạm, còn lại là id danh mục */
  refList: string | null
  /** Bàn viết: null là trang chung, còn lại là mã bài (trùng mã danh mục tài liệu) */
  desk: string | null
  /** Trang tác giả, nhân vật: null là danh sách chung */
  person: string | null
  series: string | null
  /** Chuyên trang Triết học, Lịch sử, Văn hóa: null là trang chung, '<mục>', 'mach/<mạch>' hoặc 'on' (tự kiểm tra) */
  learn: string | null
  /** Trang Tìm trong sách: null là mọi cuốn, 'bo:<mã bộ>', 'loai:<mã chủ đề>' hoặc 'sach:<id>' */
  textScope: string | null
  /** Cụm từ cần tìm ngay khi mở trang Tìm trong sách từ nơi khác (?tu=…); không ghi lại vào địa chỉ. */
  textQuery?: string
}

export const EMPTY_ROUTE: Route = {
  page: 'library',
  openId: null,
  editing: false,
  reading: null,
  scan: null,
  scanMode: null,
  adding: false,
  q: '',
  group: -1,
  cat: null,
  sort: null,
  fmt: null,
  filters: {},
  readSt: null,
  table: false,
  topic: null,
  paper: null,
  added: null,
  pg: 1,
  refList: null,
  desk: null,
  person: null,
  series: null,
  learn: null,
  textScope: null,
}

/** Các chuyên trang và địa chỉ của chúng */
export const KNOWLEDGE_SLUG = { philosophy: 'triet-hoc', history: 'lich-su', culture: 'van-hoa', marxism: 'mac-lenin', southern: 'dat-nam-bo', vietnam: 'dia-ly-viet-nam', world: 'dia-ly-the-gioi', politics: 'chinh-tri', ai: 'ai-cong-nghe', labor: 'lao-dong-ngon-ngu', aesthetics: 'my-hoc', literature: 'van-hoc', hcmParty: 'ho-chi-minh-va-dang', economics: 'kinh-te-hoc', eastern: 'tu-tuong-phuong-dong', religion: 'ton-giao', language: 'ngon-ngu-dich-thuat', research: 'phuong-phap-nghien-cuu' } as const
export type KnowledgePageId = keyof typeof KNOWLEDGE_SLUG
export const isKnowledgePage = (p: string): p is KnowledgePageId => p in KNOWLEDGE_SLUG

const groupSlug = (i: number) => CATEGORY_GROUPS[i].id

const SCAN_PATH: Record<ScanMode, string> = { one: 'quet', shelf: 'quet-ke', ebooks: 'nhap-ebook' }

export function formatRoute(r: Route): string {
  if (r.openId) {
    const base = `#/sach/${encodeURIComponent(r.openId)}`
    if (r.reading !== null) return `${base}/doc/${r.reading}`
    if (r.scan !== null) return `${base}/so-hoa${r.scan ? `/${encodeURIComponent(r.scan)}` : ''}`
    return r.editing ? `${base}/sua` : base
  }
  if (r.adding) return '#/them'
  if (r.page === 'stats') return '#/thong-ke'
  if (r.page === 'settings') return '#/cai-dat'
  if (r.page === 'games') return '#/tro-choi'
  if (r.page === 'suggest') return '#/goi-y'
  if (r.page === 'shelves') return '#/xep-ke'
  if (r.page === 'series') return r.series ? `#/bo-sach/${encodeURIComponent(r.series)}` : '#/bo-sach'
  if (r.page === 'texts') return r.textScope ? `#/tim-trong-sach?${new URLSearchParams({ trong: r.textScope })}` : '#/tim-trong-sach'
  if (r.page === 'topics') return '#/chuyen-trang'
  const topicPage = r.page in KNOWLEDGE_SLUG ? KNOWLEDGE_SLUG[r.page as KnowledgePageId] : null
  if (topicPage) return `#/${topicPage}${r.learn ? `/${r.learn}` : ''}`
  if (r.page === 'people') return r.person ? `#/tac-gia/${encodeURIComponent(r.person)}` : '#/tac-gia'
  if (r.page === 'desk') return r.desk ? `#/ban-viet/${encodeURIComponent(r.desk)}` : '#/ban-viet'
  if (r.page === 'refs') return r.refList ? `#/tai-lieu-tham-khao/${encodeURIComponent(r.refList)}` : '#/tai-lieu-tham-khao'
  if (r.page === 'quotes') {
    const qs = new URLSearchParams({ ...(r.topic ? { 'chu-de': r.topic } : {}), ...(r.paper ? { bai: r.paper } : {}) }).toString()
    return qs ? `#/trich-dan?${qs}` : '#/trich-dan'
  }
  if (r.scanMode) return `#/${SCAN_PATH[r.scanMode]}`
  const params = new URLSearchParams()
  if (r.q.trim()) params.set('q', r.q)
  if (r.cat) params.set('loai', r.cat)
  else if (r.group >= 0) params.set('nhom', groupSlug(r.group))
  if (r.sort) params.set('xep', r.sort)
  if (r.fmt) params.set('ban', FORMAT_OPTIONS.find((o) => o.key === r.fmt)!.slug)
  if (r.added) params.set('nhap', r.added)
  if (r.readSt) params.set('doc', READING_OPTIONS.find((o) => o.key === r.readSt)!.slug)
  if (r.table) params.set('xem', 'bang')
  writeCatalogFilters(params, r.filters)
  if (r.pg > 1) params.set('trang', String(r.pg))
  const qs = params.toString()
  return qs ? `#/?${qs}` : '#/'
}

/** Địa chỉ bị cắt cụt hoặc gõ tay sai ("%" lẻ) thì giữ nguyên chữ, không làm hỏng cả trang. */
const safeDecode = (s: string) => {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

export function parseRoute(hash: string): Route {
  const raw = hash.replace(/^#/, '') || '/'
  const [path, qs = ''] = raw.split('?')
  const parts = path.split('/').filter(Boolean).map(safeDecode)
  const r: Route = { ...EMPTY_ROUTE }
  if (parts[0] === 'sach' && parts[1]) {
    r.openId = parts[1]
    if (parts[2] === 'sua') r.editing = true
    if (parts[2] === 'so-hoa') r.scan = parts[3] ?? ''
    if (parts[2] === 'doc' && /^\d+$/.test(parts[3] ?? '')) r.reading = Number(parts[3])
    return r
  }
  if (parts[0] === 'thong-ke') return { ...r, page: 'stats' }
  if (parts[0] === 'cai-dat') return { ...r, page: 'settings' }
  if (parts[0] === 'tro-choi') return { ...r, page: 'games' }
  if (parts[0] === 'goi-y') return { ...r, page: 'suggest' }
  if (parts[0] === 'xep-ke') return { ...r, page: 'shelves' }
  if (parts[0] === 'bo-sach') return { ...r, page: 'series', series: parts[1] ?? null }
  if (parts[0] === 'tim-trong-sach') return { ...r, page: 'texts', textScope: new URLSearchParams(qs).get('trong'), ...(new URLSearchParams(qs).get('tu') ? { textQuery: new URLSearchParams(qs).get('tu')! } : {}) }
  if (parts[0] === 'chuyen-trang') return { ...r, page: 'topics' }
  const topicPage = (Object.keys(KNOWLEDGE_SLUG) as KnowledgePageId[]).find((k) => KNOWLEDGE_SLUG[k] === parts[0])
  if (topicPage) return { ...r, page: topicPage, learn: parts.slice(1).join('/') || null }
  if (parts[0] === 'tac-gia') return { ...r, page: 'people', person: parts[1] ?? null }
  if (parts[0] === 'tai-lieu-tham-khao') return { ...r, page: 'refs', refList: parts[1] ?? null }
  if (parts[0] === 'ban-viet') return { ...r, page: 'desk', desk: parts[1] ?? null }
  if (parts[0] === 'trich-dan') return { ...r, page: 'quotes', topic: new URLSearchParams(qs).get('chu-de'), paper: new URLSearchParams(qs).get('bai') }
  if (parts[0] === 'them') return { ...r, adding: true }
  const scan = (Object.keys(SCAN_PATH) as ScanMode[]).find((k) => SCAN_PATH[k] === parts[0])
  if (scan) return { ...r, scanMode: scan }
  const params = new URLSearchParams(qs)
  r.q = params.get('q') ?? ''
  r.table = params.get('xem') === 'bang'
  r.filters = readCatalogFilters(params)
  const xep = params.get('xep')
  if (isSortKey(xep)) r.sort = xep
  r.fmt = FORMAT_OPTIONS.find((o) => o.slug === params.get('ban'))?.key ?? null
  r.readSt = READING_OPTIONS.find((o) => o.slug === params.get('doc'))?.key ?? null
  const nhap = params.get('nhap')
  r.added = isAddedFilter(nhap) ? nhap : null
  const trang = Number(params.get('trang'))
  if (Number.isInteger(trang) && trang > 1) r.pg = trang
  const loai = params.get('loai')
  const nhom = params.get('nhom')
  if (loai) {
    const g = CATEGORY_GROUPS.findIndex((x) => x.items.some((i) => i.id === loai))
    if (g >= 0) {
      r.group = g
      r.cat = loai
    }
  } else if (nhom) {
    r.group = CATEGORY_GROUPS.findIndex((_, i) => groupSlug(i) === nhom)
  }
  return r
}

/** Hai địa chỉ chỉ khác nhau ở từ khóa tìm kiếm hoặc cách sắp xếp: thay thế thay vì thêm mục lịch sử mới. */
export function onlyQueryChanged(a: Route, b: Route): boolean {
  // Lật trang trong bản số hóa: nút Quay lại phải về trang sách, không lùi từng trang.
  if (a.openId && a.openId === b.openId && a.scan !== null && b.scan !== null) return true
  const list = (r: Route) => !r.openId && r.page === 'library' && !r.scanMode && !r.adding
  return list(a) && list(b) && a.group === b.group && a.cat === b.cat
    && a.fmt === b.fmt && a.added === b.added && a.table === b.table && a.readSt === b.readSt
    && CATALOG_FILTERS.every(({ key }) => a.filters[key] === b.filters[key])
    && (a.q !== b.q || a.sort !== b.sort)
}

type HistState = { pochacco: true; depth: number; scrollY?: number }

const histState = (): HistState | null => {
  const s = window.history.state as HistState | null
  return s && s.pochacco ? s : null
}

export const historyDepth = () => histState()?.depth ?? 0

// Vị trí cuộn ngay trước thao tác của người dùng (các nút thường cuộn lên đầu trước khi địa chỉ kịp đổi).
let scrollBeforeAction: number | null = null
if (typeof document !== 'undefined') {
  const remember = () => {
    scrollBeforeAction = window.scrollY
  }
  document.addEventListener('click', remember, true)
  document.addEventListener('keydown', remember, true)
}

export function writeHistory(hash: string, mode: 'push' | 'replace') {
  const cur = histState()
  const depth = cur?.depth ?? 0
  if (mode === 'push') {
    // Nhớ vị trí cuộn của trang hiện tại để khi quay lại thì trở về đúng chỗ.
    window.history.replaceState({ ...(cur ?? { pochacco: true, depth }), scrollY: scrollBeforeAction ?? window.scrollY }, '')
    window.history.pushState({ pochacco: true, depth: depth + 1 } satisfies HistState, '', hash)
  } else {
    window.history.replaceState({ pochacco: true, depth, scrollY: cur?.scrollY } satisfies HistState, '', hash)
  }
}

export const savedScroll = () => histState()?.scrollY
