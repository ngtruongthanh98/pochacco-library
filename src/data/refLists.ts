// Danh mục tài liệu tham khảo theo từng bài viết, lưu ở config/reflists.json trong repo dữ liệu.
import { ConfigConflict, readConfigFile, writeConfigFile } from './configStore'
import type { StoreConfig } from './githubStore'
import type { StyleId } from './references'

export type RefList = {
  id: string
  name: string
  style: StyleId
  numbered: boolean
  books: string[]
  note?: string
  createdAt: string
  updatedAt: string
}
type FileShape = { v: 1; lists: RefList[] }

const FILE = 'reflists'

export async function loadRefLists(cfg: StoreConfig): Promise<{ sha: string | null; lists: RefList[] }> {
  const r = await readConfigFile<FileShape>(cfg, FILE)
  const lists = r && Array.isArray(r.data?.lists) ? r.data.lists.filter((l) => l && l.id && Array.isArray(l.books)) : []
  return { sha: r?.sha ?? null, lists }
}

/**
 * Gộp danh mục trên máy này với bản trong repo khi repo vừa đổi ở máy khác. `base` là bản lúc đọc gần nhất:
 * có trong base mà không còn ở một bên nghĩa là bên đó đã xóa; còn lại thì lấy bản sửa sau cùng.
 */
export function mergeRefLists(base: RefList[], mine: RefList[], theirs: RefList[]): RefList[] {
  const b = new Map(base.map((l) => [l.id, l]))
  const m = new Map(mine.map((l) => [l.id, l]))
  const t = new Map(theirs.map((l) => [l.id, l]))
  const out: RefList[] = []
  for (const id of new Set([...theirs, ...mine].map((l) => l.id))) {
    const x = m.get(id)
    const y = t.get(id)
    const old = b.get(id)
    if (x && y) out.push(x.updatedAt >= y.updatedAt ? x : y)
    // Một bên đã xóa: chỉ giữ lại nếu bên kia có sửa sau lần đọc gần nhất, hoặc đây là danh mục mới.
    else {
      const only = (x ?? y)!
      if (!old || only.updatedAt > old.updatedAt) out.push(only)
    }
  }
  return out
}

/** Ghi cả tệp; nếu tệp vừa đổi ở máy khác thì đọc lại, gộp rồi ghi, không ghi đè. Trả về bản đã lưu. */
export async function saveRefLists(cfg: StoreConfig, lists: RefList[], base: { sha: string | null; lists: RefList[] }, message: string): Promise<{ sha: string; lists: RefList[] }> {
  const write = async (ls: RefList[], sha: string | null) => ({ sha: await writeConfigFile(cfg, FILE, { v: 1, lists: ls } satisfies FileShape, sha, message), lists: ls })
  try {
    return await write(lists, base.sha)
  } catch (error) {
    if (!(error instanceof ConfigConflict)) throw error
    const now = await loadRefLists(cfg)
    return write(mergeRefLists(base.lists, lists, now.lists), now.sha)
  }
}

export const newListId = () => `dm-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`

// Bản danh mục lần đọc hoặc ghi gần nhất trên máy này: dùng khi mất mạng, và làm gốc để gộp khi có mạng lại.
const CACHE = 'pochacco-library:reflists'
export const cacheRefLists = (cfg: StoreConfig, lists: RefList[]) => {
  try {
    localStorage.setItem(CACHE, JSON.stringify({ scope: `${cfg.owner}/${cfg.repo}`, lists }))
  } catch {
    /* bộ nhớ trình duyệt bị chặn */
  }
}
export const cachedRefLists = (cfg: StoreConfig): RefList[] | null => {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE) ?? 'null') as { scope: string; lists: RefList[] } | null
    return c?.scope === `${cfg.owner}/${cfg.repo}` && Array.isArray(c.lists) ? c.lists : null
  } catch {
    return null
  }
}
export const forgetRefLists = () => {
  try {
    localStorage.removeItem(CACHE)
  } catch {
    /* bỏ qua */
  }
}
