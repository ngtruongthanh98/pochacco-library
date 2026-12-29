import { applyCategoryReview, parseCategoryReview } from './categoryReview'
import { withPrintCopyIds } from './printCopies'
import type { Book } from '../types/book'
import { clearCatalogCache, readCachedShards, readLastListing, readSavedAt, writeCachedShards, type ShardRef } from './catalogCache'
import { mergeBook, sameBook } from './mergeBook'
import { canSee, noAccess, sideRepo } from './sideRepos'

export type StoreConfig = {
  owner: string
  repo: string
  token: string
  branch?: string
  /** Repo lưu tiến trình game; mặc định <repo bỏ -data>-game-data. */
  gameRepo?: string
  /** Repo giữ ảnh chụp trang sách; mặc định <repo bỏ -data>-photos. */
  photoRepo?: string
}

export const API = 'https://api.github.com'
const SESSION_KEY = 'pochacco-library:session'

/** Máy đã ghi nhớ mà bỏ không quá lâu thì phải đăng nhập lại, để máy cũ, máy cho mượn không mở mãi. */
export const IDLE_DAYS = 30

/** Phiên đăng nhập: mặc định chỉ sống trong tab (sessionStorage); "ghi nhớ" thì lưu localStorage. */
export const loadConfig = (now = Date.now()): StoreConfig | null => {
  for (const store of [() => sessionStorage, () => localStorage]) {
    try {
      const raw = store().getItem(SESSION_KEY)
      if (!raw) continue
      const { seen, ...cfg } = JSON.parse(raw) as StoreConfig & { seen?: number }
      if (seen && now - seen > IDLE_DAYS * 86_400_000) {
        store().removeItem(SESSION_KEY)
        continue
      }
      store().setItem(SESSION_KEY, JSON.stringify({ ...cfg, seen: now }))
      return cfg
    } catch {
      /* bộ nhớ trình duyệt bị chặn */
    }
  }
  return null
}

export const saveConfig = (cfg: StoreConfig, remember = false, now = Date.now()) => {
  clearConfig()
  try {
    ;(remember ? localStorage : sessionStorage).setItem(SESSION_KEY, JSON.stringify({ ...cfg, seen: now }))
  } catch {
    /* bộ nhớ trình duyệt bị chặn: phiên chỉ còn trong bộ nhớ tạm */
  }
}

/** Người dùng đã chọn "Ghi nhớ trên thiết bị này": chỉ khi đó mới giữ bản sao danh mục trên máy. */
export const isRemembered = () => {
  try {
    return !!localStorage.getItem(SESSION_KEY)
  } catch {
    return false
  }
}

export const clearConfig = () => {
  for (const store of [() => sessionStorage, () => localStorage]) {
    try {
      store().removeItem(SESSION_KEY)
    } catch {
      /* bỏ qua */
    }
  }
}

export const headers = (cfg: StoreConfig, accept = 'application/vnd.github+json') => ({
  Authorization: `Bearer ${cfg.token}`,
  Accept: accept,
  'X-GitHub-Api-Version': '2022-11-28',
})

/** Cấu hình phân loại tùy biến (config/categories.json). Chưa có tệp thì trả null: dùng bộ mặc định. */
export const fetchTaxonomy = async (cfg: StoreConfig): Promise<{ sha: string; data: unknown } | null> => {
  const ref = cfg.branch ?? 'main'
  const res = await fetch(`${API}/repos/${cfg.owner}/${cfg.repo}/contents/config/categories.json?ref=${ref}`, {
    headers: headers(cfg),
    cache: 'no-store',
  })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`Không đọc được cấu hình phân loại (HTTP ${res.status})`)
  const sha = ((await res.clone().json()) as { sha: string }).sha
  return { sha, data: await contentJson<unknown>(cfg, 'config/categories.json', ref, res) }
}

/** Ghi cấu hình phân loại; trả sha mới. Tệp vừa bị nơi khác sửa (409/422) thì báo lỗi để người dùng tải lại. */
export const saveTaxonomy = async (
  cfg: StoreConfig,
  groups: { id: string; label: string; items: { id: string; label: string }[] }[],
  sha: string | null,
  message: string,
): Promise<string> => {
  const ref = cfg.branch ?? 'main'
  const res = await fetch(`${API}/repos/${cfg.owner}/${cfg.repo}/contents/config/categories.json`, {
    method: 'PUT',
    headers: { ...headers(cfg), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message,
      branch: ref,
      content: utf8ToB64(JSON.stringify({ version: 1, groups }, null, 2) + '\n'),
      ...(sha ? { sha } : {}),
    }),
  })
  if (res.status === 409 || res.status === 422)
    throw new Error('Cấu hình phân loại vừa được thay đổi ở nơi khác. Hãy tải lại trang rồi thử lại.')
  if (res.status === 403 || res.status === 404)
    throw new Error('Token không có quyền ghi vào repo dữ liệu (cần Contents: Read and write).')
  if (!res.ok) throw new Error(`Không lưu được cấu hình phân loại (HTTP ${res.status})`)
  return ((await res.json()) as { content: { sha: string } }).content.sha
}

const fetchCategoryReview = async (cfg: StoreConfig, ref: string) => {
  try {
    const url = `${API}/repos/${cfg.owner}/${cfg.repo}/contents/config/category-review.json?ref=${encodeURIComponent(ref)}`
    const res = await fetch(url, { headers: headers(cfg, 'application/vnd.github.raw+json'), cache: 'no-store' })
    if (res.status === 404) return new Map()
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return parseCategoryReview(await res.json())
  } catch (error) {
    console.warn('Không tải được bản rà soát chủ đề.', error)
    return new Map()
  }
}

type DirEntry = { name: string; path: string; sha: string; type: string }

/** Lỗi HTTP khi đọc dữ liệu, diễn giải cho người dùng biết phải làm gì. */
export const readError = (what: string, res: Response) => {
  if (res.status === 401) return new Error('Token GitHub đã hết hạn hoặc bị thu hồi. Tạo token mới rồi tạo lại tài khoản.')
  if ((res.status === 403 || res.status === 429) && res.headers.get('x-ratelimit-remaining') === '0') {
    const at = new Date(Number(res.headers.get('x-ratelimit-reset')) * 1000)
    return new Error(`Đã dùng hết lượt gọi GitHub trong giờ này. Thử lại sau ${at.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}.`)
  }
  return new Error(`Không đọc được ${what} (HTTP ${res.status})`)
}

const isShard = (e: DirEntry) => e.type === 'file' && /^books-\d+\.json$/.test(e.name)

/** Chạy tối đa `limit` việc cùng lúc (GitHub từ chối khi có hơn 100 yêu cầu song song). */
const pool = async <T, R>(items: T[], limit: number, fn: (x: T) => Promise<R>): Promise<R[]> => {
  const out: R[] = []
  let next = 0
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++
        out[i] = await fn(items[i])
      }
    }),
  )
  return out
}

// Những gì đã tải ở lần đọc gần nhất: bản gốc của từng cuốn (để phát hiện thay đổi từ nơi khác) và tệp đang chứa nó.
let loadedReview: ReturnType<typeof parseCategoryReview> = new Map()
const loadedRaw = new Map<string, Book>()
const shardOf = new Map<string, string>()

/** Bản ghi như ứng dụng hiển thị: áp bản rà soát chủ đề và gán mã cho từng bản giấy. */
const toView = (raw: Book) => withPrintCopyIds(applyCategoryReview(raw, loadedReview.get(raw.id)))
const remember = (path: string, books: Book[]) => {
  for (const b of books) {
    loadedRaw.set(b.id, b)
    shardOf.set(b.id, path)
  }
}

export type CatalogSource = { offline: boolean }

/**
 * Đọc toàn bộ các tệp catalog/books-*.json. Tệp nào không đổi kể từ lần trước (cùng sha) thì lấy từ bộ nhớ máy,
 * nên thường chỉ phải tải vài tệp vừa sửa. Mất mạng thì dùng bản lưu gần nhất, báo qua `onSource`.
 */
export const fetchCatalog = async (cfg: StoreConfig, onSource?: (s: CatalogSource) => void): Promise<Book[]> => {
  const ref = cfg.branch ?? 'main'
  const scope = `${cfg.owner}/${cfg.repo}@${ref}`
  const useCache = isRemembered()
  let listing: ShardRef[]
  let offline = false
  try {
    // Mạng yếu có thể treo rất lâu: đã có bản lưu trên máy thì chỉ chờ 10 giây.
    const wait = useCache && (await readLastListing(scope)) ? { signal: AbortSignal.timeout(10_000) } : {}
    const dir = await fetch(`${API}/repos/${cfg.owner}/${cfg.repo}/contents/catalog?ref=${ref}`, { headers: headers(cfg), cache: 'no-store', ...wait })
    if (!dir.ok) throw readError('thư mục catalog', dir)
    listing = ((await dir.json()) as DirEntry[]).filter(isShard).map(({ path, sha }) => ({ path, sha }))
  } catch (error) {
    // fetch ném TypeError khi mất mạng, TimeoutError khi chờ quá lâu; các lỗi khác (token, quyền) phải báo cho người dùng.
    const noNet = error instanceof TypeError || (error as Error).name === 'TimeoutError'
    const last = noNet && useCache ? await readLastListing(scope) : null
    if (!last) throw noNet ? new Error('Không kết nối được GitHub. Kiểm tra mạng rồi thử lại.') : error
    listing = last
    offline = true
  }
  const cached = useCache ? await readCachedShards(listing.map((x) => x.sha)) : new Map<string, Book[]>()
  const missing = listing.filter((x) => !cached.has(x.sha))
  if (offline && missing.length) throw new Error('Không kết nối được GitHub và bản lưu trên máy chưa đủ. Kiểm tra mạng rồi thử lại.')
  const [review, fresh] = await Promise.all([
    offline ? new Map() : fetchCategoryReview(cfg, ref),
    pool(missing, 16, async ({ path, sha }) => {
      // Đọc theo sha của tệp (blob) nên nội dung luôn khớp với danh sách vừa lấy, kể cả khi có người vừa đẩy bản mới.
      const res = await fetch(`${API}/repos/${cfg.owner}/${cfg.repo}/git/blobs/${sha}`, { headers: headers(cfg, 'application/vnd.github.raw+json'), cache: 'no-store' })
      if (!res.ok) throw readError(path, res)
      return [sha, (await res.json()) as Book[]] as const
    }),
  ])
  const freshMap = new Map(fresh)
  if (useCache && !offline) void writeCachedShards(scope, listing, freshMap)
  onSource?.({ offline })
  loadedReview = review
  loadedRaw.clear()
  shardOf.clear()
  return listing.flatMap(({ path, sha }) => {
    const books = cached.get(sha) ?? freshMap.get(sha)!
    remember(path, books)
    return books.map(toView)
  })
}

/** Danh mục đã lưu trên máy, đọc ngay không chờ mạng. Chưa có hoặc thiếu tệp thì trả null. */
export const savedCatalog = async (cfg: StoreConfig): Promise<{ books: Book[]; at: string | null } | null> => {
  if (!isRemembered()) return null
  const scope = `${cfg.owner}/${cfg.repo}@${cfg.branch ?? 'main'}`
  const listing = await readLastListing(scope)
  if (!listing?.length) return null
  const shards = await readCachedShards(listing.map((x) => x.sha))
  if (listing.some((x) => !shards.has(x.sha))) return null
  return { books: listing.flatMap((x) => shards.get(x.sha)!), at: await readSavedAt(scope) }
}

export const forgetCatalog = () => {
  loadedRaw.clear()
  shardOf.clear()
  return clearCatalogCache()
}

// ---------- Ghi dữ liệu ----------

export const SHARD_SIZE = 1000

export const utf8ToB64 = (text: string) => {
  const bytes = new TextEncoder().encode(text)
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}
export const b64ToUtf8 = (b64: string) =>
  new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\n/g, '')), (c) => c.charCodeAt(0)))

/**
 * Lấy nội dung JSON từ kết quả Contents API. Với tệp trên 1 MB, GitHub không gửi nội dung kèm theo
 * (content rỗng, encoding "none"), nên phải đọc lại bản thô bằng kiểu media raw.
 */
export const contentJson = async <T>(cfg: StoreConfig, path: string, ref: string, res: Response): Promise<T> => {
  const j = (await res.json()) as { content?: string; encoding?: string }
  if (j.content && j.encoding !== 'none') return JSON.parse(b64ToUtf8(j.content)) as T
  const raw = await fetch(`${API}/repos/${cfg.owner}/${cfg.repo}/contents/${path}?ref=${ref}`, {
    headers: headers(cfg, 'application/vnd.github.raw+json'),
    cache: 'no-store',
  })
  if (!raw.ok) throw new Error(`Không đọc được ${path} (HTTP ${raw.status})`)
  return (await raw.json()) as T
}

const shardName = (n: number) => `books-${String(n).padStart(3, '0')}.json`

type FileRead = { sha: string | null; books: Book[] }

const readShard = async (cfg: StoreConfig, path: string, ref: string): Promise<FileRead> => {
  const res = await fetch(`${API}/repos/${cfg.owner}/${cfg.repo}/contents/${path}?ref=${ref}`, {
    headers: headers(cfg),
    cache: 'no-store',
  })
  if (res.status === 404) return { sha: null, books: [] }
  if (!res.ok) throw new Error(`Không đọc được ${path} (HTTP ${res.status})`)
  return { sha: (await res.clone().json()).sha, books: await contentJson<Book[]>(cfg, path, ref, res) }
}

const writeShard = async (
  cfg: StoreConfig,
  path: string,
  ref: string,
  books: Book[],
  sha: string | null,
  message: string,
) =>
  fetch(`${API}/repos/${cfg.owner}/${cfg.repo}/contents/${path}`, {
    method: 'PUT',
    headers: { ...headers(cfg), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message,
      branch: ref,
      content: utf8ToB64(JSON.stringify(books, null, 2) + '\n'),
      ...(sha ? { sha } : {}),
    }),
  })

/**
 * Thêm một hoặc nhiều bản ghi vào tệp phân mảnh cuối (sang tệp mới khi đầy), mỗi tệp một commit.
 * Mỗi lần ghi gửi kèm sha của tệp; nếu tệp vừa bị nơi khác sửa (409/422) thì đọc lại và thử
 * tối đa 3 lần, nên không ghi đè thay đổi của thiết bị khác.
 */
export const addBooks = async (cfg: StoreConfig, newBooks: Book[], message?: string): Promise<void> => {
  const ref = cfg.branch ?? 'main'
  let pending = newBooks.map(withPrintCopyIds)
  for (let attempt = 0; attempt < 3 && pending.length; attempt++) {
    const dir = await fetch(`${API}/repos/${cfg.owner}/${cfg.repo}/contents/catalog?ref=${ref}`, {
      headers: headers(cfg),
      cache: 'no-store',
    })
    const entries = dir.ok
      ? ((await dir.json()) as DirEntry[]).filter((e) => /^books-\d+\.json$/.test(e.name))
      : []
    let n = entries.map((e) => Number(e.name.slice(6, 9))).sort((a, b) => a - b).at(-1) ?? 0
    let conflict = false
    while (pending.length) {
      const path = `catalog/${shardName(n)}`
      const shard = await readShard(cfg, path, ref)
      const have = new Set(shard.books.map((b) => b.id))
      pending = pending.filter((b) => !have.has(b.id)) // đã ghi ở lần thử trước
      const room = SHARD_SIZE - shard.books.length
      if (room <= 0) {
        n++
        continue
      }
      const chunk = pending.slice(0, room)
      if (!chunk.length) break
      const msg = message ?? (chunk.length === 1 ? `Thêm sách: ${chunk[0].title}` : `Thêm ${chunk.length} sách`)
      const res = await writeShard(cfg, path, ref, [...shard.books, ...chunk], shard.sha, msg)
      if (res.ok) {
        remember(path, chunk)
        pending = pending.slice(chunk.length)
        continue
      }
      if (res.status === 409 || res.status === 422) {
        conflict = true
        break
      }
      if (res.status === 403 || res.status === 404)
        throw new Error('Token không có quyền ghi vào repo dữ liệu (cần Contents: Read and write).')
      throw new Error(`Không lưu được (HTTP ${res.status})`)
    }
    if (!conflict) return
  }
  if (pending.length) throw new Error('Danh mục vừa bị thay đổi ở nơi khác. Tải lại trang rồi thử lại.')
}

export const addBook = (cfg: StoreConfig, book: Book) => addBooks(cfg, [book])

const listShards = async (cfg: StoreConfig, ref: string) => {
  const dir = await fetch(`${API}/repos/${cfg.owner}/${cfg.repo}/contents/catalog?ref=${ref}`, {
    headers: headers(cfg),
    cache: 'no-store',
  })
  if (!dir.ok) throw new Error(`Không đọc được thư mục catalog (HTTP ${dir.status})`)
  return ((await dir.json()) as DirEntry[])
    .filter((e) => /^books-\d+\.json$/.test(e.name))
    .map((e) => e.path)
    .sort()
}

/** Bản cần ghi cho một cuốn: nếu bản trong repo đã khác lúc mở trang thì gộp từng trường, tránh ghi đè. */
const reconcile = (mine: Book, stored: Book): Book => {
  const base = loadedRaw.get(mine.id)
  return withPrintCopyIds(!base || sameBook(base, stored) ? mine : mergeBook(toView(base), mine, toView(stored)))
}

/**
 * Sửa hoặc xóa một bản ghi theo id: mở đúng tệp phân mảnh đã biết đang chứa nó (không thấy mới dò các tệp khác),
 * đọc kèm sha, ghi lại. `change` trả về bản ghi mới, hoặc null để xóa.
 */
const modifyBook = async (
  cfg: StoreConfig,
  id: string,
  change: (stored: Book) => Book | null,
  message: string,
): Promise<Book | null> => {
  const ref = cfg.branch ?? 'main'
  for (let attempt = 0; attempt < 3; attempt++) {
    const hint = shardOf.get(id)
    let hit: (FileRead & { path: string }) | undefined
    if (hint) {
      const shard = await readShard(cfg, hint, ref)
      if (shard.books.some((b) => b.id === id)) hit = { ...shard, path: hint }
    }
    if (!hit) {
      for (const path of await listShards(cfg, ref)) {
        if (path === hint) continue
        const shard = await readShard(cfg, path, ref)
        if (shard.books.some((b) => b.id === id)) {
          hit = { ...shard, path }
          break
        }
      }
    }
    if (!hit) throw new Error('Không tìm thấy sách này trong repo dữ liệu (có thể đã bị xóa ở nơi khác).')
    const next = change(hit.books.find((b) => b.id === id)!)
    const books = next ? hit.books.map((b) => (b.id === id ? next : b)) : hit.books.filter((b) => b.id !== id)
    const res = await writeShard(cfg, hit.path, ref, books, hit.sha, message)
    if (res.ok) {
      if (next) remember(hit.path, [next])
      else {
        loadedRaw.delete(id)
        shardOf.delete(id)
      }
      return next
    }
    if (res.status === 409 || res.status === 422) continue // tệp vừa đổi: đọc lại từ đầu
    if (res.status === 403 || res.status === 404)
      throw new Error('Token không có quyền ghi vào repo dữ liệu (cần Contents: Read and write).')
    throw new Error(`Không lưu được (HTTP ${res.status})`)
  }
  throw new Error('Danh mục vừa bị thay đổi ở nơi khác. Tải lại trang rồi thử lại.')
}

/** Lưu một cuốn đã sửa; trả về bản thật sự được ghi (có thể đã gộp thay đổi từ nơi khác). */
export const updateBook = async (cfg: StoreConfig, book: Book): Promise<Book> =>
  (await modifyBook(cfg, book.id, (stored) => reconcile(book, stored), `Sửa sách: ${book.title}`))!

export const deleteBook = (cfg: StoreConfig, book: Book) =>
  modifyBook(cfg, book.id, () => null, `Xóa sách: ${book.title}`)

// ---------- Ảnh bìa (kho pochacco-library-covers, riêng tư) ----------

const coverCache = new Map<string, Promise<string>>()

/** Tải một ảnh từ repo riêng tư bằng token, trả về object URL (có bộ nhớ đệm trong phiên). */
export const loadImageUrl = (cfg: StoreConfig, path: string): Promise<string> => {
  const key = `${cfg.owner}/${cfg.repo}/${path}`
  let p = coverCache.get(key)
  if (!p) {
    const ref = cfg.branch ?? 'main'
    p = fetch(`${API}/repos/${cfg.owner}/${cfg.repo}/contents/${path}?ref=${ref}`, {
      headers: headers(cfg, 'application/vnd.github.raw+json'),
    }).then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return URL.createObjectURL(await res.blob())
    })
    p.catch(() => coverCache.delete(key))
    coverCache.set(key, p)
  }
  return p
}

/** Ảnh bìa: đọc ở kho ảnh bìa; token chưa thấy kho đó, hoặc ảnh chưa có ở đó, thì đọc ở kho dữ liệu như trước. */
export const loadCoverUrl = async (cfg: StoreConfig, path: string): Promise<string> => {
  if (await canSee(cfg, 'covers').catch(() => true)) {
    try {
      return await loadImageUrl(sideRepo(cfg, 'covers'), path)
    } catch (e) {
      if ((e as Error).message !== 'HTTP 404') throw e
    }
  }
  return loadImageUrl(cfg, path)
}

/** Đăng xuất: bỏ các ảnh riêng tư còn giữ trong trang. */
export const forgetImages = () => {
  for (const p of coverCache.values()) void p.then(URL.revokeObjectURL, () => undefined)
  coverCache.clear()
}

const blobToB64 = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result).split(',')[1])
    r.onerror = () => reject(r.error)
    r.readAsDataURL(blob)
  })

/** Ghi (hoặc thay) ảnh bìa vào kho ảnh bìa, trả về giá trị cho trường `cover`. */
export const uploadCover = async (data: StoreConfig, bookId: string, blob: Blob, title: string) => {
  const cfg = sideRepo(data, 'covers')
  const ref = cfg.branch ?? 'main'
  const path = `covers/${bookId}.jpg`
  const url = `${API}/repos/${cfg.owner}/${cfg.repo}/contents/${path}`
  const head = await fetch(`${url}?ref=${ref}`, { headers: headers(cfg), cache: 'no-store' })
  const sha = head.ok ? ((await head.json()) as { sha: string }).sha : undefined
  const res = await fetch(url, {
    method: 'PUT',
    headers: { ...headers(cfg), 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: `Ảnh bìa: ${title}`, branch: ref, content: await blobToB64(blob), ...(sha ? { sha } : {}) }),
  })
  if (res.status === 403 || res.status === 404) throw new Error(noAccess(cfg.repo))
  if (!res.ok) throw new Error(`Không tải được ảnh bìa lên (HTTP ${res.status})`)
  // Dùng ngay ảnh vừa chọn: tải lại từ GitHub có thể vẫn nhận ảnh cũ trong bộ nhớ đệm HTTP (60 giây).
  coverCache.set(`${cfg.owner}/${cfg.repo}/${path}`, Promise.resolve(URL.createObjectURL(blob)))
  return `repo:${path}`
}

/** Thu nhỏ ảnh chụp về cạnh dài 900px, nén JPEG để repo gọn (thường 60-150 KB). */
export const prepareCover = async (file: File): Promise<Blob> => {
  const bmp = await createImageBitmap(file)
  const scale = Math.min(1, 900 / Math.max(bmp.width, bmp.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bmp.width * scale)
  canvas.height = Math.round(bmp.height * scale)
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Không xử lý được ảnh'))), 'image/jpeg', 0.82),
  )
}

/**
 * Ghi gộp: sửa các bản ghi đã có (theo id) và thêm bản ghi mới trong một lượt,
 * mỗi tệp phân mảnh thay đổi là một commit. Gặp xung đột thì đọc lại và thử lại.
 * Trả về các bản sửa thật sự được ghi (có thể đã gộp thay đổi từ nơi khác).
 */
export const saveBatch = async (cfg: StoreConfig, adds: Book[], updates: Book[], message: string): Promise<Book[]> => {
  const ref = cfg.branch ?? 'main'
  const mine = new Map(updates.map((b) => [b.id, b]))
  const written = new Map<string, Book>()
  for (let attempt = 0; attempt < 3; attempt++) {
    const all = await listShards(cfg, ref)
    if (!all.length) all.push(`catalog/${shardName(0)}`)
    const read = (paths: string[]) => pool(paths, 16, async (p) => ({ path: p, ...(await readShard(cfg, p, ref)) }))
    // Chỉ đọc những tệp chứa sách cần sửa, và tệp cuối nếu có sách mới; thiếu cuốn nào mới dò hết các tệp còn lại.
    const need = new Set(updates.filter((b) => !written.has(b.id)).map((b) => shardOf.get(b.id)).filter((p): p is string => !!p && all.includes(p)))
    if (adds.length) need.add(all.at(-1)!)
    let shards = await read([...need])
    const found = () => new Set(shards.flatMap((s) => s.books.map((b) => b.id)))
    if (updates.some((b) => !written.has(b.id) && !found().has(b.id))) {
      shards = [...shards, ...(await read(all.filter((p) => !need.has(p))))]
      const have = found()
      const lost = updates.filter((b) => !written.has(b.id) && !have.has(b.id))
      if (lost.length) throw new Error(`Không tìm thấy ${lost.length} sách trong repo dữ liệu (có thể đã bị xóa ở nơi khác), ví dụ «${lost[0].title}». Tải lại trang rồi thử lại.`)
    }
    const changed = new Map<string, Book[]>()
    const merged = new Map<string, Book>()
    for (const s of shards) {
      if (!s.books.some((b) => mine.has(b.id) && !written.has(b.id))) continue
      changed.set(s.path, s.books.map((b) => {
        const m = mine.get(b.id)
        if (!m || written.has(b.id)) return b
        const next = reconcile(m, b)
        merged.set(b.id, next)
        return next
      }))
    }
    const existing = found()
    let pending = adds.filter((b) => !existing.has(b.id) && !written.has(b.id)).map(withPrintCopyIds)
    let n = Number(all.at(-1)!.slice(-8, -5))
    while (pending.length) {
      const path = `catalog/${shardName(n)}`
      const base = changed.get(path) ?? shards.find((s) => s.path === path)?.books ?? []
      const room = SHARD_SIZE - base.length
      if (room <= 0) {
        n++
        continue
      }
      changed.set(path, [...base, ...pending.slice(0, room)])
      for (const b of pending.slice(0, room)) merged.set(b.id, b)
      pending = pending.slice(room)
    }
    let conflict = false
    for (const [path, books] of changed) {
      const sha = shards.find((s) => s.path === path)?.sha ?? null
      const res = await writeShard(cfg, path, ref, books, sha, message)
      if (res.ok) {
        const mineHere = books.filter((b) => merged.has(b.id))
        remember(path, mineHere)
        for (const b of mineHere) written.set(b.id, b)
        continue
      }
      if (res.status === 409 || res.status === 422) {
        conflict = true
        break
      }
      if (res.status === 403 || res.status === 404)
        throw new Error('Token không có quyền ghi vào repo dữ liệu (cần Contents: Read and write).')
      throw new Error(`Không lưu được (HTTP ${res.status})`)
    }
    if (!conflict) return updates.map((b) => written.get(b.id) ?? b)
    // Một phần đã ghi xong (nằm trong `written`); lần thử sau chỉ làm phần còn lại.
  }
  throw new Error('Danh mục vừa bị thay đổi ở nơi khác. Tải lại trang rồi thử lại.')
}
