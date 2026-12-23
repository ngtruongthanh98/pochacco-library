import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { b64ToUtf8, utf8ToB64 } from '../data/githubStore'
import { loadReading, mergeReading, sameReading, saveReading, withStatus, type ReadingEntry } from '../data/reading'
import { findByIsbn, haveOf, maybeSame, printsWithoutIsbn } from '../search/buyCheck'
import { formatRoute, parseRoute } from '../router'
import type { Book } from '../types/book'

const e = (at: string, p: Partial<ReadingEntry> = {}): ReadingEntry => ({ at, ...p })
const pl = (at: string, pos: string) => ({ kind: 'pdf' as const, fileId: 'f', pos, label: `trang ${pos}`, at })

describe('trạng thái đọc', () => {
  test('gộp hai máy: trạng thái và chỗ đọc lấy riêng bên mới hơn', () => {
    const phone = { a: e('2', { status: 'done' as const, place: pl('1', '10') }), b: e('1', { status: 'want' as const }) }
    const pc = { a: e('1', { status: 'reading' as const, place: pl('3', '40') }), c: e('5') }
    const m = mergeReading(phone, pc)
    expect(m.a.status).toBe('done')
    expect(m.a.place!.pos).toBe('40')
    expect(Object.keys(m)).toEqual(['a', 'b', 'c'])
    expect(sameReading(m, mergeReading(pc, phone))).toBe(true)
  })
  test('bỏ đánh dấu ở một máy không bị máy kia làm sống lại', () => {
    expect(mergeReading({ a: withStatus(undefined, null, new Date(2000)) }, { a: withStatus(undefined, 'reading', new Date(1000)) }).a.status).toBeUndefined()
  })
  test('ngày bắt đầu, ngày đọc xong', () => {
    const start = withStatus(undefined, 'reading', new Date(2026, 11, 1, 9))
    const done = withStatus({ ...start, place: pl('x', '9') }, 'done', new Date(2026, 11, 23, 9))
    expect([done.started, done.finished, done.place?.pos]).toEqual(['2026-12-01', '2026-12-23', '9'])
    expect(withStatus(done, 'reading', new Date(2027, 0, 2)).started).toBe('2027-01-02')
  })
})

describe('ghi lên GitHub', () => {
  const cfg = { owner: 'o', repo: 'r', token: 't' }
  let file: string | null
  let version: number
  beforeEach(() => {
    file = null
    version = 0
    vi.stubGlobal('fetch', async (_: string, init?: RequestInit) => {
      if (init?.method !== 'PUT')
        return file === null ? new Response('{}', { status: 404 }) : new Response(JSON.stringify({ sha: `s${version}`, content: utf8ToB64(file), encoding: 'base64' }))
      const body = JSON.parse(String(init.body)) as { content: string; sha?: string }
      if (file !== null && body.sha !== `s${version}`) return new Response('{}', { status: body.sha ? 409 : 422 })
      file = b64ToUtf8(body.content)
      version++
      return new Response(JSON.stringify({ content: { sha: `s${version}` } }))
    })
  })
  afterEach(() => vi.unstubAllGlobals())
  test('máy khác vừa ghi thì gộp, không ghi đè', async () => {
    const first = await saveReading(cfg, { a: e('1', { status: 'reading' }) }, null, 'x')
    await saveReading(cfg, { ...first.books, b: e('2', { status: 'want' }) }, first.sha, 'máy khác')
    const mine = await saveReading(cfg, { a: e('3', { status: 'done' }) }, first.sha, 'máy này')
    expect(mine.books.b.status).toBe('want')
    expect((await loadReading(cfg)).books.a.status).toBe('done')
  })
})

test('lọc theo trạng thái đọc nằm trong địa chỉ', () => {
  const r = parseRoute('#/?doc=dang-doc')
  expect(r.readSt).toBe('reading')
  expect(formatRoute(r)).toBe('#/?doc=dang-doc')
})

describe('kiểm tra khi mua', () => {
  const mk = (id: string, title: string, p: Partial<Book> = {}): Book => ({ id, title, type: 'book', holdings: [{ kind: 'print' }], status: 'owned', createdAt: '', updatedAt: '', ...p }) as Book
  const books = [
    mk('1', 'Nhà giả kim'),
    mk('2', 'Lịch sử triết học', { subtitle: 'Từ Kant đến Hegel' }),
    mk('3', 'Triết học', { holdings: [], isbn10: '0306406152' }),
    mk('4', 'Chiến tranh và hòa bình', { originalTitle: 'War and Peace', status: 'wishlist' }),
  ]
  test('nhan đề có đuôi “Tái bản” vẫn nhận ra', () => expect(maybeSame(books, 'Nhà Giả Kim (Tái Bản 2020)').map((b) => b.id)).toEqual(['1']))
  test('nhan đề gốc', () => expect(maybeSame(books, 'War and Peace')[0].id).toBe('4'))
  test('tên ngắn không kéo theo sách khác', () => {
    expect(maybeSame(books, 'Triết học cho mọi người')).toEqual([])
    expect(maybeSame(books, 'Lịch sử triết học phương Tây').map((b) => b.id)).toEqual(['2'])
  })
  test('ISBN-10 trong thư viện khớp mã vạch 13 số', () => expect(findByIsbn(books, '9780306406157')?.id).toBe('3'))
  test('phân biệt bản giấy, bản điện tử, muốn mua', () => {
    expect(books.map(haveOf)).toEqual(['print', 'print', 'ebook', 'wish'])
    expect(printsWithoutIsbn(books)).toBe(2)
  })
})
