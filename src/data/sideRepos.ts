// Các kho phụ đặt cạnh kho dữ liệu: ảnh bìa, chữ trong sách, ảnh chụp trang, bản sao lưu.
import { API, headers, type StoreConfig } from './githubStore'

export type SideRepo = 'covers' | 'texts' | 'photos' | 'backups'
export const sideRepoName = (cfg: StoreConfig, kind: SideRepo) => (kind === 'photos' && cfg.photoRepo) || `${cfg.repo.replace(/-data$/, '')}-${kind}`

const made = new WeakMap<StoreConfig, Map<SideRepo, StoreConfig>>()
/** Cùng tài khoản và token, nhưng trỏ vào kho phụ. */
export const sideRepo = (cfg: StoreConfig, kind: SideRepo): StoreConfig => {
  let m = made.get(cfg)
  if (!m) made.set(cfg, (m = new Map()))
  let c = m.get(kind)
  if (!c) m.set(kind, (c = { ...cfg, repo: sideRepoName(cfg, kind), branch: 'main' }))
  return c
}

export const noAccess = (name: string) =>
  `Token của app chưa có quyền ghi vào kho ${name}. Vào GitHub, mục Settings > Developer settings > Personal access tokens, mở đúng token đang dùng, thêm kho này với quyền Contents: Read and write.`

const seen = new WeakMap<StoreConfig, Map<SideRepo, Promise<boolean>>>()
/** Token có thấy kho phụ không. Hỏi một lần; chưa thấy hoặc lỗi mạng thì lần sau hỏi lại. */
export const canSee = (cfg: StoreConfig, kind: SideRepo, fresh = false): Promise<boolean> => {
  let m = seen.get(cfg)
  if (!m) seen.set(cfg, (m = new Map()))
  const old = m.get(kind)
  if (old && !fresh) return old
  const p = fetch(`${API}/repos/${cfg.owner}/${sideRepoName(cfg, kind)}`, { headers: headers(cfg), cache: 'no-store' }).then((r) => {
    if (r.ok) return true
    if (r.status === 404 || r.status === 403) return false
    throw new Error(`HTTP ${r.status}`)
  })
  p.catch(() => m.delete(kind))
  m.set(kind, p)
  return p
}

/** Các kho phụ token chưa thấy. Lỗi mạng thì coi như không sao, lúc ghi sẽ báo. */
export const missingRepos = async (cfg: StoreConfig, kinds: SideRepo[]): Promise<string[]> => {
  const ok = await Promise.all(kinds.map((k) => canSee(cfg, k, true).catch(() => true)))
  return kinds.filter((_, i) => !ok[i]).map((k) => sideRepoName(cfg, k))
}
