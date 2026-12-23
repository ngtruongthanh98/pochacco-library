import { gzipSync, strToU8 } from 'fflate'
import { API, headers, isRemembered, readError, type StoreConfig } from './githubStore'
import type { BookText } from './pdfText'
import { canSee, noAccess, sideRepo } from './sideRepos'

/**
 * Chữ trong sách, mỗi tệp PDF một tệp texts/<mã tệp Drive>.json.gz trong kho pochacco-library-texts, nên bóc một lần dùng được ở mọi máy.
 * Trên máy lưu theo sha trong IndexedDB khi chọn "Ghi nhớ trên thiết bị này"; nếu không thì chỉ giữ trong phiên.
 */
export type TextEntry = { fileId: string; sha: string; size: number; /** Bản còn nằm ở kho dữ liệu cũ */ old?: boolean }

const DIR = 'texts'
const EXT = '.json.gz'
const DB = 'pochacco-library-texts'
const STORE = 'texts'
const session = new Map<string, ArrayBuffer>()

const idb = async <T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> => {
  if (!isRemembered()) return undefined
  try {
    const db = await new Promise<IDBDatabase>((ok, no) => {
      const r = indexedDB.open(DB, 1)
      r.onupgradeneeded = () => r.result.createObjectStore(STORE)
      r.onsuccess = () => ok(r.result)
      r.onerror = () => no(r.error)
    })
    try {
      return await new Promise<T>((ok, no) => {
        const tx = db.transaction(STORE, mode)
        const r = fn(tx.objectStore(STORE))
        tx.oncomplete = () => ok(r.result)
        tx.onerror = tx.onabort = () => no(tx.error)
      })
    } finally {
      db.close()
    }
  } catch {
    return undefined
  }
}

const listDir = async (cfg: StoreConfig): Promise<TextEntry[]> => {
  // Đọc theo cây git: danh sách kiểu contents chỉ trả về tối đa 1.000 tệp.
  const res = await fetch(`${API}/repos/${cfg.owner}/${cfg.repo}/git/trees/${encodeURIComponent(`${cfg.branch ?? 'main'}:${DIR}`)}`, { headers: headers(cfg), cache: 'no-store' })
  if (res.status === 404) return []
  if (!res.ok) throw readError('kho chữ trong sách', res)
  return ((await res.json()) as { tree: { path: string; sha: string; size: number }[] }).tree
    .filter((x) => x.path.endsWith(EXT))
    .map((x) => ({ fileId: x.path.slice(0, -EXT.length), sha: x.sha, size: x.size }))
}

export async function listTexts(cfg: StoreConfig): Promise<TextEntry[]> {
  const [now, before] = await Promise.all([canSee(cfg, 'texts').then((ok) => (ok ? listDir(sideRepo(cfg, 'texts')) : [])), listDir(cfg)])
  const have = new Set(now.map((x) => x.fileId))
  const all = [...now, ...before.filter((x) => !have.has(x.fileId)).map((x) => ({ ...x, old: true }))]
  // Bỏ các bản đã bị thay hoặc xóa trên kho.
  const keep = new Set(all.map((x) => x.sha))
  const old = ((await idb('readonly', (s) => s.getAllKeys())) ?? []).map(String).filter((k) => !keep.has(k))
  for (const k of old) await idb('readwrite', (s) => s.delete(k))
  return all
}

/** Các sha đã có sẵn trên máy, để báo dung lượng còn phải tải. */
export async function localShas(): Promise<Set<string>> {
  return new Set([...session.keys(), ...((await idb('readonly', (s) => s.getAllKeys())) ?? []).map(String)])
}

export async function loadText(data: StoreConfig, entry: TextEntry, signal?: AbortSignal): Promise<ArrayBuffer> {
  const have = session.get(entry.sha) ?? ((await idb('readonly', (s) => s.get(entry.sha))) as ArrayBuffer | undefined)
  if (have) return have
  const cfg = entry.old ? data : sideRepo(data, 'texts')
  const res = await fetch(`${API}/repos/${cfg.owner}/${cfg.repo}/git/blobs/${entry.sha}`, { headers: headers(cfg, 'application/vnd.github.raw+json'), signal })
  if (!res.ok) throw readError('chữ trong sách', res)
  const buf = await res.arrayBuffer()
  const saved = await idb('readwrite', (s) => s.put(buf, entry.sha))
  if (saved === undefined) session.set(entry.sha, buf)
  return buf
}

const toB64 = (bytes: Uint8Array) => {
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}

export async function saveText(data: StoreConfig, fileId: string, text: BookText, title: string, old?: TextEntry): Promise<TextEntry> {
  const cfg = sideRepo(data, 'texts')
  const bytes = gzipSync(strToU8(JSON.stringify(text)), { level: 9, mtime: 0 })
  const branch = cfg.branch ?? 'main'
  const url = `${API}/repos/${cfg.owner}/${cfg.repo}/contents/${DIR}/${encodeURIComponent(fileId)}${EXT}`
  const put = (sha?: string) =>
    fetch(url, {
      method: 'PUT',
      headers: { ...headers(cfg), 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: `Chữ trong sách: ${title}`, branch, content: toB64(bytes), ...(sha ? { sha } : {}) }),
    })
  let res = await put(old?.old ? undefined : old?.sha)
  // 409: kho vừa có người ghi việc khác; gửi lại là được.
  for (let i = 0; res.status === 409 && i < 3; i++) {
    await new Promise((r) => setTimeout(r, 600 * (i + 1)))
    res = await put(old?.old ? undefined : old?.sha)
  }
  if (res.status === 422) throw new Error('Cuốn này vừa được thêm ở nơi khác. Tải lại trang để thấy.')
  if (res.status === 403 || res.status === 404) throw new Error(noAccess(cfg.repo))
  if (!res.ok) throw new Error(`Không lưu được chữ trong sách (HTTP ${res.status})`)
  const { content } = (await res.json()) as { content: { sha: string; size: number } }
  const entry = { fileId, sha: content.sha, size: bytes.length }
  const buf = bytes.slice().buffer
  if ((await idb('readwrite', (s) => s.put(buf, entry.sha))) === undefined) session.set(entry.sha, buf)
  return entry
}

export const forgetTexts = async () => {
  session.clear()
  // Danh sách sách rút gọn mà trang Học Phật giữ lại.
  for (const store of [localStorage, sessionStorage]) store.removeItem('pochacco-library:hoc-phat:library')
  try {
    indexedDB.deleteDatabase(DB)
  } catch {
    /* bỏ qua */
  }
}
