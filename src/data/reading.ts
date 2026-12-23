// Trạng thái đọc và chỗ đang đọc của từng cuốn, lưu ở config/reading.json trong repo dữ liệu
// (tách khỏi catalog để mỗi lần lật sách không phải ghi lại cả tệp danh mục).
import { ConfigConflict, readConfigFile, writeConfigFile } from './configStore'
import type { StoreConfig } from './githubStore'
import type { PlaceKind } from './lastPage'

export type ReadingStatus = 'want' | 'reading' | 'done'
export const READING_OPTIONS: { key: ReadingStatus; label: string; slug: string }[] = [
  { key: 'want', label: 'Muốn đọc', slug: 'muon-doc' },
  { key: 'reading', label: 'Đang đọc', slug: 'dang-doc' },
  { key: 'done', label: 'Đã đọc', slug: 'da-doc' },
]
export const readingLabel = (s: ReadingStatus) => READING_OPTIONS.find((o) => o.key === s)!.label

export type Place = {
  kind: PlaceKind | 'print'
  /** Tệp Drive đang đọc; sách giấy thì không có */
  fileId?: string
  pos: string
  label: string
  /** Từ 0 đến 1 */
  percent?: number
  at: string
}
export type ReadingEntry = {
  status?: ReadingStatus
  /** Lần đổi trạng thái gần nhất */
  at: string
  started?: string
  finished?: string
  place?: Place
}
export type ReadingMap = Record<string, ReadingEntry>
type FileShape = { v: 1; books: ReadingMap }

const FILE = 'reading'
const later = (a?: string, b?: string) => (a ?? '') >= (b ?? '')

/** Gộp hai bản từ hai máy: trạng thái và chỗ đọc được xét riêng, bên nào sửa sau thì lấy bên đó. */
export function mergeReading(a: ReadingMap, b: ReadingMap): ReadingMap {
  const out: ReadingMap = {}
  for (const id of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) {
    const x = a[id]
    const y = b[id]
    if (!x || !y) {
      out[id] = x ?? y
      continue
    }
    const { place: _, ...head } = later(x.at, y.at) ? x : y
    const place = later(x.place?.at, y.place?.at) ? x.place : y.place
    out[id] = place ? { ...head, place } : head
  }
  return out
}

const stable = (m: ReadingMap) =>
  JSON.stringify(Object.keys(m).sort().map((k) => [k, m[k].status, m[k].at, m[k].started, m[k].finished, m[k].place?.at, m[k].place?.pos]))
export const sameReading = (a: ReadingMap, b: ReadingMap) => stable(a) === stable(b)

/** Đổi trạng thái; null là bỏ đánh dấu (giữ lại mốc thời gian để máy khác cũng bỏ theo). */
export function withStatus(entry: ReadingEntry | undefined, status: ReadingStatus | null, now = new Date()): ReadingEntry {
  const at = now.toISOString()
  const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const place = entry?.place ? { place: entry.place } : {}
  if (!status) return { at, ...place }
  if (status === 'want') return { status, at, ...place }
  if (status === 'reading') return { status, at, started: entry?.status === 'reading' && entry.started ? entry.started : day, ...place }
  return { status, at, ...(entry?.started ? { started: entry.started } : {}), finished: day, ...place }
}

export async function loadReading(cfg: StoreConfig): Promise<{ sha: string | null; books: ReadingMap }> {
  const r = await readConfigFile<FileShape>(cfg, FILE)
  const raw = r?.data?.books
  const books: ReadingMap = {}
  if (raw && typeof raw === 'object') for (const [id, e] of Object.entries(raw)) if (e && typeof e.at === 'string') books[id] = e
  return { sha: r?.sha ?? null, books }
}

/** Ghi; tệp vừa đổi ở máy khác thì đọc lại, gộp rồi ghi tiếp. Trả về bản đã lưu. */
export async function saveReading(cfg: StoreConfig, books: ReadingMap, sha: string | null, message: string) {
  let cur = { sha, books }
  for (let i = 0; ; i++) {
    try {
      return { sha: await writeConfigFile(cfg, FILE, { v: 1, books: cur.books } satisfies FileShape, cur.sha, message), books: cur.books }
    } catch (e) {
      if (!(e instanceof ConfigConflict) || i >= 3) throw e
      const now = await loadReading(cfg)
      cur = { sha: now.sha, books: mergeReading(now.books, cur.books) }
    }
  }
}

// ---------- Trên máy này ----------

/** Các cuốn vừa mở ở trình đọc trên máy này, mới nhất trước. */
export type Recent = { id: string; place: Place }
const CACHE_KEY = 'pochacco-library:reading'
const RECENT_KEY = 'pochacco-library:recent-reads'

const readJson = <T>(key: string): T | null => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') as T | null
  } catch {
    return null
  }
}
const writeJson = (key: string, v: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(v))
  } catch {
    /* bộ nhớ trình duyệt bị chặn */
  }
}
const scopeOf = (cfg: StoreConfig) => `${cfg.owner}/${cfg.repo}`

/** Bản sao trên máy: giữ thay đổi chưa kịp ghi lên GitHub (mất mạng, đóng tab sớm). */
export const cachedReading = (cfg: StoreConfig): ReadingMap => {
  const c = readJson<{ scope: string; books: ReadingMap }>(CACHE_KEY)
  return c?.scope === scopeOf(cfg) && c.books ? c.books : {}
}
export const cacheReading = (cfg: StoreConfig, books: ReadingMap) => writeJson(CACHE_KEY, { scope: scopeOf(cfg), books })
export const loadRecents = (): Recent[] => {
  const r = readJson<Recent[]>(RECENT_KEY)
  return Array.isArray(r) ? r.filter((x) => x?.id && x.place?.at) : []
}
export const saveRecents = (r: Recent[]) => writeJson(RECENT_KEY, r.slice(0, 12))
export const forgetReading = () => {
  for (const k of [CACHE_KEY, RECENT_KEY])
    try {
      localStorage.removeItem(k)
    } catch {
      /* bỏ qua */
    }
}
