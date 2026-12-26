import { API, headers, readError, type StoreConfig } from './githubStore'
import { canSee, sideRepo } from './sideRepos'
import { monthBoundaries, type TextSnapshot } from '../search/researchReadiness'

const EXT = '.json.gz'
/** Read-only snapshots of the actual Git text directories; no OCR content is downloaded. */
async function snapshot(cfg: StoreConfig, until: string, signal?: AbortSignal): Promise<string[]> {
  const root = `${API}/repos/${cfg.owner}/${cfg.repo}`
  const res = await fetch(`${root}/commits?sha=${encodeURIComponent(cfg.branch ?? 'main')}&until=${encodeURIComponent(until)}&per_page=1`, { headers: headers(cfg), signal })
  if (res.status === 409) return [] // kho mới chưa có commit
  if (!res.ok) throw readError('lịch sử kho chữ', res)
  const commits = await res.json() as { sha: string }[]
  if (!commits.length) return []
  const tree = await fetch(`${root}/git/trees/${encodeURIComponent(commits[0].sha + ':texts')}`, { headers: headers(cfg), signal })
  if (tree.status === 404) return [] // thời điểm đó chưa có thư mục texts
  if (!tree.ok) throw readError('mốc kho chữ', tree)
  const body = await tree.json() as { truncated?: boolean; tree: { path: string; type?: string }[] }
  if (body.truncated || !Array.isArray(body.tree)) throw new Error('Mốc kho chữ không đầy đủ, chưa thể tính thống kê đáng tin cậy.')
  return body.tree.filter((x) => x.path.endsWith(EXT) && x.type !== 'tree').map((x) => x.path.slice(0, -EXT.length))
}

/** Baseline plus 12 month-end snapshots, combining both repos so migration isn't counted twice. */
export async function loadTextHistory(cfg: StoreConfig, onProgress: (done: number, total: number) => void, signal?: AbortSignal): Promise<TextSnapshot[]> {
  if (!await canSee(cfg, 'texts', true)) throw new Error('Chưa có quyền đọc kho chữ riêng. Cần quyền đọc cả kho dữ liệu và kho chữ để thống kê lịch sử.')
  const out: TextSnapshot[] = []
  const bounds = monthBoundaries()
  for (const { month, until } of bounds) {
    if (signal?.aborted) throw new DOMException('Đã dừng', 'AbortError')
    const both = await Promise.all([snapshot(cfg, until, signal), snapshot(sideRepo(cfg, 'texts'), until, signal)])
    out.push({ month, ids: new Set(both.flat()) })
    onProgress(out.length, bounds.length)
  }
  return out
}
