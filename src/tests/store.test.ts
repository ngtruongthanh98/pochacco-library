import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { b64ToUtf8, deleteBook, fetchCatalog, saveBatch, updateBook, utf8ToB64, type StoreConfig } from '../data/githubStore'
import { linkEditions, unlinkEdition } from '../data/linkEditions'
import { mergeRefLists, saveRefLists, type RefList } from '../data/refLists'
import { otherEditions } from '../search/editions'
import type { Book } from '../types/book'

const cfg: StoreConfig = { owner: 'o', repo: 'r', token: 't' }
const mk = (id: string, p: Partial<Book> = {}): Book => ({ id, type: 'book', title: `Sách ${id}`, holdings: [], status: 'owned', createdAt: '1', updatedAt: '1', ...p })

/** GitHub giả lập: tệp trong bộ nhớ, sha đổi theo nội dung, từ chối ghi khi sha cũ. */
let files: Map<string, string>
let calls: string[]
let onPut: (() => void) | null
const sha = (s: string) => `${s.length}-${[...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7)}`
const put = (path: string, data: unknown) => files.set(path, JSON.stringify(data))
const get = <T,>(path: string) => JSON.parse(files.get(path)!) as T
const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status })

beforeEach(() => {
  files = new Map()
  calls = []
  onPut = null
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const u = new URL(url)
    const path = u.pathname.replace('/repos/o/r/', '')
    calls.push(`${init?.method ?? 'GET'} ${path}`)
    if (path.startsWith('git/blobs/')) {
      const hit = [...files.values()].find((v) => sha(v) === path.slice(10))
      return hit ? new Response(hit) : json({}, 404)
    }
    const file = path.replace('contents/', '')
    if (init?.method === 'PUT') {
      onPut?.()
      const body = JSON.parse(String(init.body)) as { content: string; sha?: string }
      const cur = files.get(file)
      if (cur !== undefined && !body.sha) return json({}, 422)
      if (cur !== undefined && body.sha !== sha(cur)) return json({}, 409)
      files.set(file, b64ToUtf8(body.content))
      return json({ content: { sha: sha(files.get(file)!) } })
    }
    const inside = [...files.keys()].filter((k) => k.startsWith(`${file}/`))
    if (inside.length) return json(inside.map((k) => ({ name: k.split('/').at(-1), path: k, type: 'file', sha: sha(files.get(k)!) })))
    const text = files.get(file)
    if (text === undefined) return json({}, 404)
    if (String(new Headers(init?.headers).get('accept')).includes('raw')) return new Response(text)
    return json({ sha: sha(text), content: utf8ToB64(text), encoding: 'base64' })
  })
  for (let i = 0; i < 30; i++) put(`catalog/books-${String(i).padStart(3, '0')}.json`, [mk(`a${i}`), mk(`b${i}`)])
})
afterEach(() => vi.unstubAllGlobals())
const load = async (id: string) => (await fetchCatalog(cfg)).find((b) => b.id === id)!

describe('sửa sách', () => {
  test('mở thẳng tệp chứa sách, không dò hết', async () => {
    const b = await load('b29')
    calls = []
    await updateBook(cfg, { ...b, year: 2020 })
    expect(calls).toEqual(['GET contents/catalog/books-029.json', 'PUT contents/catalog/books-029.json'])
    expect(get<Book[]>('catalog/books-029.json')[1].year).toBe(2020)
  })
  test('sách đã chuyển sang tệp khác vẫn tìm ra', async () => {
    const b = await load('b29')
    put('catalog/books-029.json', [mk('a29')])
    put('catalog/books-005.json', [mk('a5'), mk('b29')])
    await updateBook(cfg, { ...b, year: 2020 })
    expect(get<Book[]>('catalog/books-005.json')[1].year).toBe(2020)
  })
  test('nơi khác sửa trường khác: giữ cả hai', async () => {
    const b = await load('a3')
    put('catalog/books-003.json', [mk('a3', { publisher: 'NXB Tri thức', updatedAt: '2' }), mk('b3')])
    const saved = await updateBook(cfg, { ...b, year: 2020, updatedAt: '3' })
    expect(saved).toMatchObject({ publisher: 'NXB Tri thức', year: 2020, updatedAt: '3' })
    expect(get<Book[]>('catalog/books-003.json')[0]).toMatchObject({ publisher: 'NXB Tri thức', year: 2020 })
  })
  test('cùng sửa một trường: báo xung đột, không ghi đè', async () => {
    const b = await load('a3')
    put('catalog/books-003.json', [mk('a3', { year: 1999, updatedAt: '2' }), mk('b3')])
    await expect(updateBook(cfg, { ...b, year: 2020 })).rejects.toThrow('năm')
    expect(get<Book[]>('catalog/books-003.json')[0].year).toBe(1999)
  })
  test('tệp đổi đúng lúc ghi: đọc lại rồi gộp', async () => {
    const b = await load('a3')
    onPut = () => {
      onPut = null
      put('catalog/books-003.json', [mk('a3', { place: 'Hà Nội' }), mk('b3'), mk('moi')])
    }
    await updateBook(cfg, { ...b, year: 2020 })
    const now = get<Book[]>('catalog/books-003.json')
    expect(now.map((x) => x.id)).toEqual(['a3', 'b3', 'moi'])
    expect(now[0]).toMatchObject({ place: 'Hà Nội', year: 2020 })
  })
  test('sửa hai lần liền không tự xung đột', async () => {
    const b = await load('a3')
    const one = await updateBook(cfg, { ...b, year: 2020, updatedAt: '2' })
    await updateBook(cfg, { ...one, year: 2021, updatedAt: '3' })
    expect(get<Book[]>('catalog/books-003.json')[0].year).toBe(2021)
  })
  test('xóa', async () => {
    await deleteBook(cfg, await load('a3'))
    expect(get<Book[]>('catalog/books-003.json').map((x) => x.id)).toEqual(['b3'])
  })
})

describe('ghi gộp', () => {
  test('chỉ đọc tệp liên quan, thêm vào tệp cuối', async () => {
    const all = await fetchCatalog(cfg)
    calls = []
    const upd = ['a1', 'b7'].map((id) => ({ ...all.find((b) => b.id === id)!, year: 2001 }))
    await saveBatch(cfg, [mk('moi')], upd, 'x')
    expect(calls.filter((c) => c.startsWith('GET contents/catalog/')).length).toBe(3)
    expect(get<Book[]>('catalog/books-007.json')[1].year).toBe(2001)
    expect(get<Book[]>('catalog/books-029.json').map((b) => b.id)).toEqual(['a29', 'b29', 'moi'])
  })
  test('xung đột giữa chừng: không thêm trùng, không mất', async () => {
    const all = await fetchCatalog(cfg)
    let k = 0
    onPut = () => {
      if (++k === 2) put('catalog/books-029.json', [mk('a29'), mk('b29'), mk('khac')])
    }
    await saveBatch(cfg, [mk('moi')], [{ ...all.find((b) => b.id === 'a1')!, year: 2001 }], 'x')
    expect(get<Book[]>('catalog/books-029.json').map((b) => b.id)).toEqual(['a29', 'b29', 'khac', 'moi'])
    expect(get<Book[]>('catalog/books-001.json')[0].year).toBe(2001)
  })
})

describe('nối ấn bản', () => {
  const a = mk('1', { title: 'Câu chuyện triết học', authors: [{ literal: 'Will Durant' }] })
  const b = mk('2', { title: 'Câu truyện triết học', authors: [{ literal: 'Will Durant' }] })
  const twin = mk('3', { title: 'Câu truyện triết học', authors: [{ literal: 'Will Durant' }] })
  test('nối rồi thấy nhau, kể cả bản đã tự khớp nhan đề; tách ra được', () => {
    const r = linkEditions(a, b, [a, b, twin])
    if ('error' in r) throw new Error(r.error)
    expect(r.updated.map((x) => x.id).sort()).toEqual(['1', '2', '3'])
    const all = r.updated
    expect(otherEditions(all.find((x) => x.id === '1')!, all).length).toBe(2)
    const out = unlinkEdition(all.find((x) => x.id === '1')!)
    expect(otherEditions(out, all)).toEqual([])
  })
  test('khác tập thì từ chối', () => {
    expect(linkEditions({ ...a, volume: '1' }, { ...b, volume: '2' }, [a, b])).toHaveProperty('error')
  })
})

describe('danh mục tài liệu tham khảo', () => {
  const l = (id: string, at: string, books: string[] = []): RefList => ({ id, name: id, style: 'vn', numbered: true, books, createdAt: '0', updatedAt: at })
  test('gộp: mới ở hai máy, xóa ở một máy, sửa sau thắng', () => {
    const base = [l('chung', '1'), l('xoa', '1')]
    const out = mergeRefLists(base, [l('chung', '3', ['m']), l('toi', '2')], [l('chung', '2', ['t']), l('xoa', '1'), l('ho', '2')])
    expect(out.map((x) => x.id).sort()).toEqual(['chung', 'ho', 'toi'])
    expect(out.find((x) => x.id === 'chung')!.books).toEqual(['m'])
  })
  test('lúc mở trang đọc hỏng thì lưu không xóa danh mục đang có', async () => {
    put('config/reflists.json', { v: 1, lists: [l('cu', '1')] })
    const r = await saveRefLists(cfg, [l('moi', '2')], { sha: null, lists: [] }, 'x')
    expect(r.lists.map((x) => x.id).sort()).toEqual(['cu', 'moi'])
  })
})
