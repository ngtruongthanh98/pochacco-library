import { useCallback, useEffect, useRef, useState } from 'react'
import type { StoreConfig } from './githubStore'
import { cachedReading, cacheReading, loadReading, loadRecents, mergeReading, sameReading, saveReading, saveRecents, withStatus, type Place, type ReadingMap, type ReadingStatus, type Recent } from './reading'

/**
 * Trạng thái đọc: đổi ngay trên màn hình và trong bộ nhớ máy, rồi ghi lên GitHub sau một nhịp.
 * Chưa ghi được (mất mạng) thì giữ lại, thử lại khi có mạng hoặc ở lần mở sau.
 */
export function useReading(cfg: StoreConfig | null) {
  const [books, setBooks] = useState<ReadingMap>(() => (cfg ? cachedReading(cfg) : {}))
  const [recents, setRecents] = useState<Recent[]>(loadRecents)
  const [unsaved, setUnsaved] = useState(false)
  const now = useRef(books)
  const sha = useRef<string | null>(null)
  const pending = useRef<string | null>(null)
  const timer = useRef(0)
  const queue = useRef(Promise.resolve())

  const show = useCallback(
    (next: ReadingMap) => {
      now.current = next
      setBooks(next)
      if (cfg) cacheReading(cfg, next)
    },
    [cfg],
  )

  const flush = useCallback(() => {
    window.clearTimeout(timer.current)
    const message = pending.current
    if (!cfg || message === null) return
    pending.current = null
    queue.current = queue.current.then(async () => {
      try {
        const saved = await saveReading(cfg, now.current, sha.current, message)
        sha.current = saved.sha
        const merged = mergeReading(saved.books, now.current)
        if (!sameReading(merged, now.current)) show(merged)
        setUnsaved(false)
      } catch {
        pending.current ??= message
        setUnsaved(true)
      }
    })
  }, [cfg, show])

  const later = useCallback(
    (message: string) => {
      pending.current = message
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(flush, 1500)
    },
    [flush],
  )

  useEffect(() => {
    if (!cfg) return
    let live = true
    show(cachedReading(cfg))
    setRecents(loadRecents())
    loadReading(cfg)
      .then((r) => {
        if (!live) return
        sha.current = r.sha
        const merged = mergeReading(r.books, now.current)
        show(merged)
        if (!sameReading(merged, r.books)) later('Trạng thái đọc: ghi thay đổi còn chờ')
      })
      .catch(() => undefined)
    const onHide = () => document.visibilityState === 'hidden' && flush()
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('online', flush)
    return () => {
      live = false
      flush()
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('online', flush)
    }
  }, [cfg, flush, later, show])

  const setStatus = (id: string, title: string, status: ReadingStatus | null) => {
    show({ ...now.current, [id]: withStatus(now.current[id], status) })
    later(`${status === 'done' ? 'Đã đọc' : status === 'reading' ? 'Đang đọc' : status === 'want' ? 'Muốn đọc' : 'Bỏ đánh dấu đọc'}: ${title}`)
  }

  /** Ghi chỗ đang đọc. Chỉ đẩy lên GitHub với cuốn đánh dấu "Đang đọc"; cuốn khác chỉ nhớ trên máy này. */
  const setPlace = (id: string, title: string, place: Place) => {
    const cur = now.current[id]
    if (place.kind !== 'print') {
      const list = [{ id, place }, ...loadRecents().filter((r) => r.id !== id)]
      saveRecents(list)
      setRecents(list)
    }
    if (cur?.status !== 'reading' || (cur.place?.pos === place.pos && cur.place.fileId === place.fileId)) return
    show({ ...now.current, [id]: { ...cur, place } })
    later(`Đọc: ${title}, ${place.label}`)
  }

  const forgetRecent = (id: string) => {
    const list = loadRecents().filter((r) => r.id !== id)
    saveRecents(list)
    setRecents(list)
  }

  return { books, recents, unsaved, setStatus, setPlace, forgetRecent }
}
