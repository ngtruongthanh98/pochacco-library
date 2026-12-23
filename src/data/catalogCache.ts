import type { Book } from '../types/book'

/**
 * Bộ nhớ đệm danh mục trên máy (IndexedDB). Khóa là mã sha của tệp trên GitHub: nội dung đổi thì sha đổi,
 * nên bản lưu không bao giờ cũ so với khóa của nó. Chỉ dùng khi người dùng chọn "Ghi nhớ trên thiết bị này".
 * Mọi lỗi (trình duyệt chặn, hết chỗ) đều bỏ qua: ứng dụng chỉ chậm hơn chứ không hỏng.
 */
const DB = 'pochacco-library'
const SHARDS = 'shards'
const META = 'meta'

const open = (): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => {
      req.result.createObjectStore(SHARDS)
      req.result.createObjectStore(META)
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
    req.onblocked = () => reject(new Error('blocked'))
  })

const run = async <T>(mode: IDBTransactionMode, fn: (tx: IDBTransaction) => T): Promise<T> => {
  const db = await open()
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction([SHARDS, META], mode)
      const out = fn(tx)
      tx.oncomplete = () => resolve(out)
      tx.onerror = tx.onabort = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}

export type ShardRef = { path: string; sha: string }

export const readCachedShards = async (shas: string[]): Promise<Map<string, Book[]>> => {
  const out = new Map<string, Book[]>()
  try {
    await run('readonly', (tx) => {
      for (const sha of shas) {
        const r = tx.objectStore(SHARDS).get(sha)
        r.onsuccess = () => {
          if (Array.isArray(r.result)) out.set(sha, r.result as Book[])
        }
      }
    })
  } catch {
    out.clear()
  }
  return out
}

/** Danh sách tệp của lần tải gần nhất, để mở được danh mục khi mất mạng. */
export const readLastListing = async (scope: string): Promise<ShardRef[] | null> => {
  try {
    const req = await run('readonly', (tx) => tx.objectStore(META).get(scope))
    return Array.isArray(req.result) ? (req.result as ShardRef[]) : null
  } catch {
    return null
  }
}

/** Lần gần nhất danh mục được đối chiếu với GitHub trên máy này. */
export const readSavedAt = async (scope: string): Promise<string | null> => {
  try {
    const req = await run('readonly', (tx) => tx.objectStore(META).get(`${scope}:at`))
    return typeof req.result === 'string' ? req.result : null
  } catch {
    return null
  }
}

/** Ghi các tệp mới tải và bỏ những bản không còn dùng. */
export const writeCachedShards = async (scope: string, listing: ShardRef[], fresh: Map<string, Book[]>): Promise<void> => {
  try {
    await run('readwrite', (tx) => {
      const store = tx.objectStore(SHARDS)
      for (const [sha, books] of fresh) store.put(books, sha)
      const keep = new Set(listing.map((x) => x.sha))
      const keys = store.getAllKeys()
      keys.onsuccess = () => {
        for (const k of keys.result) if (!keep.has(String(k))) store.delete(k)
      }
      tx.objectStore(META).put(listing, scope)
      tx.objectStore(META).put(new Date().toISOString(), `${scope}:at`)
    })
  } catch {
    /* không lưu được thì lần sau tải lại */
  }
}

export const clearCatalogCache = async (): Promise<void> => {
  try {
    await run('readwrite', (tx) => {
      tx.objectStore(SHARDS).clear()
      tx.objectStore(META).clear()
    })
  } catch {
    /* bỏ qua */
  }
}
