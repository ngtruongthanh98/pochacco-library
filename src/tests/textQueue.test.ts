import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { addedTexts, progressOf, resetRun, runJobs, runState, saveSkips, skipKind, skippedTexts, stopRun, type Job, type Tools } from '../data/textQueue'
import { NoTextError, type BookText } from '../data/pdfText'
import type { Book } from '../types/book'

const book = (id: string, files = [`f-${id}`]) => ({ id, title: `Sách ${id}`, holdings: files.map((fileId) => ({ kind: 'ebook', format: 'pdf', storage: 'gdrive', fileId })) }) as unknown as Book
const books = new Map(['a', 'b', 'c', 'd'].map((x) => [x, book(x)]))
const groups = [{ id: 'g', name: 'G', books: ['a', 'b', 'khong-co'] }, { id: 'h', name: 'H', books: ['c', 'a', 'd'] }]
const T: BookText = { v: 1, pages: [[1, 0]], text: 'x' }
const jobs = (): Job[] => progressOf(groups, books, () => false, {}).left
const tools = (o: Partial<Tools> = {}): Tools => ({ read: async () => T, save: async (j) => ({ fileId: j.fileId, sha: j.fileId, size: 1 }), needSignIn: () => false, skip: () => undefined, ...o })
beforeEach(resetRun)
afterEach(() => vi.unstubAllGlobals())

test('đếm tiến độ, lấy xen kẽ, không tính trùng', () => {
  expect(jobs().map((j) => j.book.id)).toEqual(['a', 'c', 'b', 'd'])
  const p = progressOf(groups, books, (f) => f === 'f-a', { 'f-c': { why: '', kind: 'scan', at: '' } })
  expect(p).toMatchObject({ total: 4, done: 1, skipped: 1 })
  expect(p.left.map((j) => j.book.id)).toEqual(['b', 'd'])
  expect(progressOf([groups[1]], books, () => false, {}).total).toBe(3)
})
test('cuốn ảnh quét thì bỏ qua và ghi lại, cuốn sau vẫn làm', async () => {
  const skipped: string[] = []
  await runJobs(jobs(), tools({ read: async (j) => { if (j.book.id === 'c') throw new NoTextError('Tệp này là ảnh quét, chưa có lớp chữ để tìm.'); return T }, skip: (j) => void skipped.push(j.book.id) }))
  expect(skipped).toEqual(['c'])
  expect([...addedTexts().keys()]).toEqual(['f-a', 'f-b', 'f-d'])
  expect(skippedTexts()['f-c'].kind).toBe('scan')
  expect(runState()).toMatchObject({ running: false, paused: null })
})
test('bị chặn, hết giờ đăng nhập, lỗi liên tiếp: tạm dừng', async () => {
  await runJobs(jobs(), tools({ read: async () => { throw Object.assign(new Error('chặn'), { name: 'DriveBlocked' }) } }))
  expect(runState()).toMatchObject({ i: 1, paused: { why: 'blocked' } })
  let n = 0
  await runJobs(jobs(), tools({ needSignIn: () => ++n > 2 }))
  expect(runState().paused?.why).toBe('signin')
  expect(addedTexts().size).toBe(2)
  await runJobs(jobs(), tools({ read: async () => { throw new Error('HTTP 500') } }))
  expect(runState()).toMatchObject({ i: 3, paused: { why: 'errors' } })
  expect(Object.keys(skippedTexts())).toEqual([])
})
test('treo lâu thì sang cuốn sau; bấm dừng thì dừng hẳn', async () => {
  await runJobs(jobs().slice(0, 2), tools({ read: (j) => (j.book.id === 'a' ? new Promise(() => undefined) : Promise.resolve(T)) }), 20)
  expect(runState().log.map((x) => !!x.note)).toEqual([true, false])
  let go: () => void = () => undefined
  const saved: string[] = []
  const w = runJobs(jobs(), tools({ read: () => new Promise((ok) => (go = () => ok(T))), save: async (j) => (saved.push(j.fileId), { fileId: j.fileId, sha: '', size: 1 }) }))
  stopRun()
  go()
  await w
  expect(saved).toEqual([])
  expect(runState().running).toBe(false)
})
test('phân loại lỗi', () => {
  expect(skipKind(new Error('Google Drive không cho đọc tệp này. Hãy chia sẻ'))).toBe('access')
  expect(skipKind(new Error('Lớp chữ của tệp này bị hỏng'))).toBe('broken')
  expect(skipKind(new Error('Lỗi Google Drive (HTTP 500).'))).toBeNull()
})
test('ghi danh sách bỏ qua: gộp với bản ở kho khi xung đột', async () => {
  let file = { sha: '1', files: { x: { kind: 'scan' } } as Record<string, object> }
  let first = true
  vi.stubGlobal('fetch', async (_u: string, init: RequestInit = {}) => {
    if (!init.method) return Response.json({ sha: file.sha, content: Buffer.from(JSON.stringify({ v: 1, files: file.files })).toString('base64'), encoding: 'base64' })
    if (first) {
      first = false
      file = { sha: '2', files: { ...file.files, y: { kind: 'scan' } } }
      return new Response('{}', { status: 409 })
    }
    file = { sha: '3', files: JSON.parse(Buffer.from(JSON.parse(init.body as string).content, 'base64').toString()).files }
    return Response.json({ content: { sha: '3' } })
  })
  const out = await saveSkips({ owner: 'o', repo: 'r', token: 't' }, { z: { kind: 'scan', why: '', at: '' } }, ['x'])
  expect(Object.keys(out).sort()).toEqual(['y', 'z'])
  expect(Object.keys(file.files).sort()).toEqual(['y', 'z'])
})
