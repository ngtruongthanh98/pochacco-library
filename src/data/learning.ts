// Các mục đã học ở hai chuyên trang, lưu ở config/learning.json trong kho dữ liệu để máy nào cũng thấy.
import { useCallback, useEffect, useRef, useState } from 'react'
import { ConfigConflict, readConfigFile, writeConfigFile } from './configStore'
import type { StoreConfig } from './githubStore'

/** "<chuyên trang>/<mục>" → lần đổi gần nhất; on = false là đã bỏ đánh dấu. */
export type Learned = Record<string, { on: boolean; at: string }>
type FileShape = { v: 1; items: Learned }
const FILE = 'learning'
const KEY = 'pochacco-library:learning'

export const mergeLearned = (a: Learned, b: Learned): Learned => {
  const out = { ...a }
  for (const [k, v] of Object.entries(b)) if (!out[k] || v.at >= out[k].at) out[k] = v
  return out
}
const same = (a: Learned, b: Learned) => Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([k, v]) => b[k]?.at === v.at)

const cached = (): Learned => {
  try {
    return (JSON.parse(localStorage.getItem(KEY) ?? '{}') as Learned) ?? {}
  } catch {
    return {}
  }
}
const load = async (cfg: StoreConfig) => {
  const r = await readConfigFile<FileShape>(cfg, FILE)
  return { sha: r?.sha ?? null, items: r?.data?.items ?? {} }
}
async function save(cfg: StoreConfig, mine: Learned): Promise<Learned> {
  for (let i = 0; ; i++) {
    const now = await load(cfg)
    const items = mergeLearned(now.items, mine)
    if (same(items, now.items)) return items
    try {
      await writeConfigFile(cfg, FILE, { v: 1, items } satisfies FileShape, now.sha, 'Tiến độ học triết học, lịch sử')
      return items
    } catch (e) {
      if (!(e instanceof ConfigConflict) || i >= 3) throw e
    }
  }
}
export const forgetLearning = () => localStorage.removeItem(KEY)

export function useLearning(cfg: StoreConfig) {
  const [items, setItems] = useState<Learned>(cached)
  const [failed, setFailed] = useState(false)
  const now = useRef(items)
  const timer = useRef(0)
  const dirty = useRef(false)
  const show = useCallback((next: Learned) => {
    now.current = next
    setItems(next)
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
      /* bộ nhớ trình duyệt bị chặn */
    }
  }, [])
  const flush = useCallback(() => {
    window.clearTimeout(timer.current)
    if (!dirty.current) return
    dirty.current = false
    save(cfg, now.current).then(
      (r) => {
        setFailed(false)
        show(mergeLearned(r, now.current))
      },
      () => {
        dirty.current = true
        setFailed(true)
      },
    )
  }, [cfg, show])
  useEffect(() => {
    let live = true
    load(cfg).then((r) => {
      if (!live) return
      const all = mergeLearned(r.items, now.current)
      show(all)
      if (!same(all, r.items)) {
        dirty.current = true
        flush()
      }
    }, () => undefined)
    const onHide = () => document.visibilityState === 'hidden' && flush()
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('online', flush)
    return () => {
      live = false
      flush()
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('online', flush)
    }
  }, [cfg, flush, show])
  const toggle = (key: string) => {
    show({ ...now.current, [key]: { on: !now.current[key]?.on, at: new Date().toISOString() } })
    dirty.current = true
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(flush, 1500)
  }
  return { has: (key: string) => !!items[key]?.on, toggle, failed }
}
