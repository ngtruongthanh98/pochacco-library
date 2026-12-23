// Hàng chờ bóc chữ: danh sách sách chọn sẵn ở config/text-queue.json, làm dần mỗi ngày một ít ngay trong trình duyệt.
// Cuốn không bóc được (ảnh quét, lớp chữ hỏng, tệp chưa chia sẻ) ghi ở config/text-skip.json để lần sau và máy khác khỏi thử lại.
import { useSyncExternalStore } from 'react'
import type { Book, EbookHolding } from '../types/book'
import { ConfigConflict, readConfigFile, writeConfigFile } from './configStore'
import type { StoreConfig } from './githubStore'
import type { TextEntry } from './textStore'

export type QueueGroup = { id: string; name: string; books: string[] }
export type Skip = { why: string; kind: 'scan' | 'broken' | 'access'; at: string }
export type SkipMap = Record<string, Skip>
export type Job = { book: Book; holding: EbookHolding; fileId: string; group: string }

const QUEUE = 'text-queue'
const SKIP = 'text-skip'

export async function loadQueue(cfg: StoreConfig): Promise<{ groups: QueueGroup[]; skip: SkipMap }> {
  const [q, s] = await Promise.all([readConfigFile<{ groups?: QueueGroup[] }>(cfg, QUEUE), readConfigFile<{ files?: SkipMap }>(cfg, SKIP)])
  return {
    groups: Array.isArray(q?.data.groups) ? q.data.groups.filter((g) => g?.id && Array.isArray(g.books)) : [],
    skip: s?.data.files && typeof s.data.files === 'object' ? s.data.files : {},
  }
}
/** Ghi thêm hoặc bỏ bớt các tệp không bóc được; đọc lại trước khi ghi nên hai máy cùng làm không đè nhau. */
export async function saveSkips(cfg: StoreConfig, add: SkipMap, remove: string[] = []): Promise<SkipMap> {
  for (let i = 0; ; i++) {
    const now = await readConfigFile<{ files?: SkipMap }>(cfg, SKIP)
    const files = { ...now?.data.files, ...add }
    for (const id of remove) delete files[id]
    try {
      await writeConfigFile(cfg, SKIP, { v: 1, files }, now?.sha ?? null, remove.length ? 'Kho chữ: thử lại sách đã bỏ qua' : `Kho chữ: ghi ${Object.keys(add).length} sách không bóc được`)
      return files
    } catch (e) {
      if (!(e instanceof ConfigConflict) || i >= 3) throw e
    }
  }
}

export const pdfsOf = (b: Book) =>
  b.holdings.flatMap((h, at) => (h.kind === 'ebook' && h.format === 'pdf' && h.storage === 'gdrive' && h.fileId ? [{ holding: h, at, fileId: h.fileId }] : []))

export type Progress = { total: number; done: number; skipped: number; left: Job[] }
/** Một nhóm (hoặc mọi nhóm): bao nhiêu cuốn đã có chữ, đã bỏ qua, còn lại. Mọi nhóm thì lấy xen kẽ để nhóm nào cũng tiến. */
export function progressOf(groups: QueueGroup[], books: Map<string, Book>, have: (fileId: string) => boolean, skip: SkipMap): Progress {
  const out: Progress = { total: 0, done: 0, skipped: 0, left: [] }
  const seen = new Set<string>()
  const longest = Math.max(0, ...groups.map((g) => g.books.length))
  for (let i = 0; i < longest; i++)
    for (const g of groups) {
      const book = books.get(g.books[i])
      const files = book ? pdfsOf(book) : []
      if (!book || !files.length || seen.has(book.id)) continue
      seen.add(book.id)
      out.total++
      if (files.some((f) => have(f.fileId))) out.done++
      else if (skip[files[0].fileId]) out.skipped++
      else out.left.push({ book, holding: files[0].holding, fileId: files[0].fileId, group: g.id })
    }
  return out
}

// ---------- Chạy hàng chờ ----------

export type RunState = {
  running: boolean
  i: number
  n: number
  title: string
  page: number
  pages: number
  log: { fileId: string; title: string; note?: string; skip?: boolean }[]
  /** Vì sao dừng giữa chừng */
  paused: null | { why: 'signin' | 'blocked' | 'errors'; text: string }
}
const IDLE: RunState = { running: false, i: 0, n: 0, title: '', page: 0, pages: 0, log: [], paused: null }
/** Không nhúc nhích lâu thế này thì bỏ cuốn đó, sang cuốn sau. */
export const STALL = 120_000

export type Tools = {
  read: (job: Job, onProgress: (page: number, pages: number) => void, stop: () => boolean) => Promise<import('./pdfText').BookText>
  save: (job: Job, text: import('./pdfText').BookText) => Promise<TextEntry>
  /** Đang cần đăng nhập Google mà chưa đăng nhập hoặc vừa hết giờ */
  needSignIn: () => boolean
  skip: (job: Job, s: Skip) => void | Promise<void>
}

let state: RunState = IDLE
const subs = new Set<() => void>()
const set = (p: Partial<RunState>) => {
  state = { ...state, ...p }
  for (const f of subs) f()
}
/** Mỗi lần chạy có một số riêng; bấm dừng hay đăng xuất là đổi số. */
let turn = 0
const added = new Map<string, TextEntry>()
const skippedNow: SkipMap = {}

export const runState = () => state
export const addedTexts = () => added
export const skippedTexts = () => skippedNow
export const useRun = () =>
  useSyncExternalStore((f) => {
    subs.add(f)
    return () => void subs.delete(f)
  }, runState)
export const stopRun = () => {
  turn++
  set({ running: false })
}
export const resetRun = () => {
  stopRun()
  added.clear()
  for (const k of Object.keys(skippedNow)) delete skippedNow[k]
  set(IDLE)
}

/** Vì sao một cuốn không bóc được: bỏ hẳn (ảnh quét, chữ hỏng, không có quyền) hay chỉ trục trặc tạm thời (null). */
export function skipKind(e: Error): Skip['kind'] | null {
  if (/ảnh quét/.test(e.message)) return 'scan'
  if (/bị hỏng|Invalid PDF|password|No password/i.test(e.message)) return 'broken'
  if (/không cho đọc tệp này/.test(e.message)) return 'access'
  return null
}

export async function runJobs(jobs: Job[], tools: Tools, stall = STALL): Promise<void> {
  if (state.running || !jobs.length) return
  const mine = ++turn
  const live = () => turn === mine
  set({ ...IDLE, running: true, n: jobs.length })
  let bad = 0
  for (const [i, job] of jobs.entries()) {
    if (!live()) return
    if (tools.needSignIn()) return set({ running: false, paused: { why: 'signin', text: 'Đã hết giờ đăng nhập Google.' } })
    const title = job.book.title
    set({ i: i + 1, title, page: 0, pages: 0 })
    let stuck = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let giveUp: (e: Error) => void = () => undefined
    const watch = new Promise<never>((_ok, no) => (giveUp = no))
    watch.catch(() => undefined)
    const beat = () => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        stuck = true
        giveUp(new Error('Tải quá lâu không xong, để lại lần sau.'))
      }, stall)
    }
    beat()
    try {
      const text = await Promise.race([
        tools.read(
          job,
          (page, pages) => {
            beat()
            if (live() && (page % 5 === 0 || page === pages)) set({ page, pages })
          },
          () => !live() || stuck,
        ),
        watch,
      ])
      clearTimeout(timer)
      if (!live()) return
      const entry = await tools.save(job, text)
      if (!live()) return
      added.set(job.fileId, entry)
      bad = 0
      set({ log: [...state.log, { fileId: job.fileId, title }] })
    } catch (err) {
      clearTimeout(timer)
      if (!live()) return
      const e = err as Error
      if (e.name === 'AbortError') return set({ running: false })
      const kind = skipKind(e)
      if (kind) {
        const s: Skip = { kind, why: e.message, at: new Date().toISOString() }
        skippedNow[job.fileId] = s
        await tools.skip(job, s)
        if (!live()) return
      }
      set({ log: [...state.log, { fileId: job.fileId, title, note: e.message, ...(kind ? { skip: true } : {}) }] })
      // Google đang chặn: đi tiếp chỉ làm bị chặn lâu hơn.
      if (e.name === 'DriveBlocked') return set({ running: false, paused: { why: 'blocked', text: 'Google đang tạm chặn tải tệp. Nghỉ một lúc hoặc để mai làm tiếp.' } })
      if (e.name === 'DriveOffline' || (!kind && ++bad >= 3)) return set({ running: false, paused: { why: 'errors', text: e.name === 'DriveOffline' ? 'Mất kết nối mạng.' : 'Ba cuốn liên tiếp gặp lỗi nên tạm dừng.' } })
    }
  }
  if (live()) set({ running: false })
}

// ---------- Hôm nay làm được bao nhiêu (trên máy này) ----------

const DAY = 'pochacco-library:text-day'
const today = () => new Date().toLocaleDateString('sv')
export const doneToday = (): number => {
  try {
    const d = JSON.parse(localStorage.getItem(DAY) ?? 'null') as { day: string; n: number } | null
    return d?.day === today() ? d.n : 0
  } catch {
    return 0
  }
}
export const countToday = () => {
  try {
    localStorage.setItem(DAY, JSON.stringify({ day: today(), n: doneToday() + 1 }))
  } catch {
    /* bỏ qua */
  }
}
