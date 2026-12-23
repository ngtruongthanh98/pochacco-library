// Giữ các bài ở Bàn viết: gõ tới đâu nhớ ngay trên máy tới đó, rồi ghi lên kho sau một nhịp nghỉ tay.
// Một kho chung cho cả ứng dụng, để rời trang giữa lúc đang ghi không bị hai bản đè nhau.
import { useEffect, useSyncExternalStore } from 'react'
import { ConfigConflict, readConfigFile, writeConfigFile } from './configStore'
import { emptyDesk, mergeDesk, readDesk, sameDesk, type Desk } from './desk'
import { API, headers, type StoreConfig } from './githubStore'

const PREFIX = 'ban-viet-'
const LOCAL = 'pochacco-library:desk:'
export const IDLE = 8000

/** base: bản trong kho lần đọc hoặc ghi gần nhất; mine: bản đang viết. */
type Entry = { base: Desk | null; sha: string | null; mine: Desk; gone?: boolean }
export type SaveState = 'saved' | 'waiting' | 'saving' | 'failed'
export type DeskSnapshot = { desks: Map<string, Desk>; state: SaveState; ready: boolean; error: string | null }

export class DeskStore {
  private items = new Map<string, Entry>()
  private snap: DeskSnapshot = { desks: new Map(), state: 'saved', ready: false, error: null }
  private subs = new Set<() => void>()
  private timer = 0
  private queue: Promise<void> = Promise.resolve()
  private lastLoad = 0
  private scope: string
  private cfg: StoreConfig

  constructor(cfg: StoreConfig) {
    this.cfg = cfg
    this.scope = `${cfg.owner}/${cfg.repo}`
    for (const [id, e] of readLocal(this.scope)) this.items.set(id, e)
    // Lần mở trước còn chữ chưa kịp ghi lên kho.
    this.emit({ state: this.dirty().length ? 'waiting' : 'saved' })
  }

  subscribe = (f: () => void) => {
    this.subs.add(f)
    return () => void this.subs.delete(f)
  }
  get = () => this.snap

  private emit(p: Partial<DeskSnapshot>) {
    this.snap = { ...this.snap, desks: new Map([...this.items].filter(([, e]) => !e.gone).map(([id, e]) => [id, e.mine])), ...p }
    for (const f of this.subs) f()
  }
  private put(id: string, e: Entry) {
    this.items.set(id, e)
    writeLocal(this.scope, id, e)
  }
  private drop(id: string) {
    this.items.delete(id)
    writeLocal(this.scope, id, null)
  }
  private dirty() {
    return [...this.items].filter(([, e]) => e.gone || !sameDesk(e.base, e.mine)).map(([id]) => id)
  }

  /** Đọc các bài từ kho; chỉ tải tệp đã đổi so với bản trên máy. */
  load = (force = false): Promise<void> => {
    if (!force && Date.now() - this.lastLoad < 60_000) return this.queue
    this.lastLoad = Date.now()
    this.queue = this.queue.then(async () => {
      try {
        const files = await listFiles(this.cfg)
        await Promise.all(
          files.map(async ({ id, sha }) => {
            const old = this.items.get(id)
            if (old?.sha === sha) return
            const r = await readConfigFile<unknown>(this.cfg, PREFIX + id)
            const theirs = r && readDesk(r.data, id)
            if (!theirs) return
            // Đọc lại, vì trong lúc tải người dùng có thể gõ tiếp.
            const now = this.items.get(id)
            const mine = !now || sameDesk(now.base, now.mine) ? theirs : mergeDesk(now.base, now.mine, theirs)
            this.put(id, { base: theirs, sha: r.sha, mine, ...(now?.gone ? { gone: true } : {}) })
          }),
        )
        const live = new Set(files.map((f) => f.id))
        for (const [id, e] of [...this.items])
          if (e.sha && !live.has(id)) {
            // Máy khác đã xóa: chỉ giữ khi máy này còn chữ chưa ghi.
            if (e.gone || sameDesk(e.base, e.mine)) this.drop(id)
            else this.put(id, { ...e, base: null, sha: null })
          }
        this.emit({ ready: true, error: null, state: this.dirty().length ? 'waiting' : 'saved' })
        if (this.dirty().length) this.later()
      } catch (e) {
        this.lastLoad = 0
        this.emit({ ready: true, error: (e as Error).message, state: this.dirty().length ? 'failed' : 'saved' })
      }
    })
    return this.queue
  }

  update = (id: string, name: string, fn: (d: Desk) => Desk) => {
    const e = this.items.get(id)
    const cur = e && !e.gone ? e.mine : emptyDesk(id, name)
    const next = fn(cur)
    if (next === cur) return
    this.put(id, { base: e?.base ?? null, sha: e?.sha ?? null, mine: { ...next, updatedAt: new Date().toISOString() } })
    this.emit({ state: this.snap.state === 'saving' ? 'saving' : 'waiting' })
    this.later()
  }
  remove = (id: string) => {
    const e = this.items.get(id)
    if (!e) return
    if (!e.sha) this.drop(id)
    else this.put(id, { ...e, gone: true })
    this.emit({ state: this.dirty().length ? 'waiting' : 'saved' })
    this.flush()
  }

  private later() {
    globalThis.clearTimeout(this.timer)
    this.timer = globalThis.setTimeout(this.flush, IDLE) as unknown as number
  }

  flush = (): Promise<void> => {
    globalThis.clearTimeout(this.timer)
    if (!this.dirty().length) return this.queue
    this.queue = this.queue.then(async () => {
      const ids = this.dirty()
      if (!ids.length) return
      this.emit({ state: 'saving' })
      let failed: string | null = null
      for (const id of ids)
        try {
          await this.saveOne(id)
        } catch (e) {
          failed = (e as Error).message
        }
      const left = this.dirty().length > 0
      this.emit({ state: failed ? 'failed' : left ? 'waiting' : 'saved', error: failed })
      if (left && !failed) this.later()
    })
    return this.queue
  }

  private async saveOne(id: string) {
    for (let i = 0; ; i++) {
      const e = this.items.get(id)
      if (!e) return
      try {
        if (e.gone) {
          await deleteFile(this.cfg, id, e.sha!, `Bàn viết: xóa phần viết của ${e.mine.name}`)
          if (this.items.get(id)?.gone) this.drop(id)
          return
        }
        const sent = e.mine
        const sha = await writeConfigFile(this.cfg, PREFIX + id, sent, e.sha, `Bàn viết: ${sent.name}`)
        const now = this.items.get(id) ?? e
        this.put(id, { ...now, base: sent, sha })
        return
      } catch (err) {
        if (!(err instanceof ConfigConflict) || i >= 3) throw err
        const r = await readConfigFile<unknown>(this.cfg, PREFIX + id)
        const theirs = r && readDesk(r.data, id)
        const now = this.items.get(id) ?? e
        if (!theirs) this.put(id, { ...now, base: null, sha: null })
        else if (now.gone) this.put(id, { ...now, sha: r.sha })
        else this.put(id, { base: theirs, sha: r.sha, mine: mergeDesk(now.base, now.mine, theirs) })
      }
    }
  }
}

async function listFiles(cfg: StoreConfig): Promise<{ id: string; sha: string }[]> {
  const res = await fetch(`${API}/repos/${cfg.owner}/${cfg.repo}/contents/config?ref=${cfg.branch ?? 'main'}`, { headers: headers(cfg), cache: 'no-store' })
  if (res.status === 404) return []
  if (!res.ok) throw new Error(`Không đọc được danh sách bài viết (HTTP ${res.status})`)
  const files = (await res.json()) as { name: string; sha: string }[]
  return files.filter((f) => f.name.startsWith(PREFIX) && f.name.endsWith('.json')).map((f) => ({ id: f.name.slice(PREFIX.length, -5), sha: f.sha }))
}
async function deleteFile(cfg: StoreConfig, id: string, sha: string, message: string) {
  const res = await fetch(`${API}/repos/${cfg.owner}/${cfg.repo}/contents/config/${PREFIX}${id}.json`, {
    method: 'DELETE',
    headers: { ...headers(cfg), 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, sha, branch: cfg.branch ?? 'main' }),
  })
  if (res.status === 409 || res.status === 422) throw new ConfigConflict('Bài vừa được sửa ở nơi khác.')
  if (!res.ok && res.status !== 404) throw new Error(`Không xóa được (HTTP ${res.status})`)
}

// ---------- Trên máy này ----------

const localKey = (scope: string, id: string) => `${LOCAL}${scope}:${id}`
function readLocal(scope: string): [string, Entry][] {
  const out: [string, Entry][] = []
  try {
    const head = localKey(scope, '')
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (!k?.startsWith(head)) continue
      const id = k.slice(head.length)
      const e = JSON.parse(localStorage.getItem(k) ?? 'null') as Entry | null
      const mine = e && readDesk(e.mine, id)
      if (e && mine) out.push([id, { base: e.base ? readDesk(e.base, id) : null, sha: e.sha ?? null, mine, ...(e.gone ? { gone: true } : {}) }])
    }
  } catch {
    /* bộ nhớ trình duyệt bị chặn */
  }
  return out
}
function writeLocal(scope: string, id: string, e: Entry | null) {
  try {
    if (e) localStorage.setItem(localKey(scope, id), JSON.stringify(e))
    else localStorage.removeItem(localKey(scope, id))
  } catch {
    /* đầy bộ nhớ: vẫn còn trong trang và sẽ ghi lên kho */
  }
}

let shared: { key: string; store: DeskStore } | null = null
export function deskStore(cfg: StoreConfig): DeskStore {
  const key = `${cfg.owner}/${cfg.repo}@${cfg.token}`
  if (shared?.key !== key) shared = { key, store: new DeskStore(cfg) }
  return shared.store
}
/** Đăng xuất: xóa bản trên máy, trừ bài còn chữ chưa kịp ghi lên kho. */
export function forgetDesks() {
  shared = null
  try {
    for (const k of Object.keys(localStorage)) {
      if (!k.startsWith(LOCAL)) continue
      const e = JSON.parse(localStorage.getItem(k) ?? 'null') as Entry | null
      if (!e || (!e.gone && sameDesk(e.base, e.mine))) localStorage.removeItem(k)
    }
  } catch {
    /* bỏ qua */
  }
}

export function useDesks(cfg: StoreConfig) {
  const store = deskStore(cfg)
  const snap = useSyncExternalStore(store.subscribe, store.get)
  useEffect(() => {
    void store.load()
    const onSee = () => void (document.visibilityState === 'hidden' ? store.flush() : store.load())
    const online = () => void store.flush()
    document.addEventListener('visibilitychange', onSee)
    window.addEventListener('online', online)
    window.addEventListener('pagehide', online)
    return () => {
      void store.flush()
      document.removeEventListener('visibilitychange', onSee)
      window.removeEventListener('online', online)
      window.removeEventListener('pagehide', online)
    }
  }, [store])
  return { ...snap, update: store.update, remove: store.remove, flush: store.flush }
}
