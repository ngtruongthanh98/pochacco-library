import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { checkDesk, citedBooks, citesIn, curly, daysLeft, dueText, emptyDesk, exportDesk, headNumbers, keyFor, mergeDesk, mergeText, newSection, parseOutline, quoteToken, quoteUse, readDesk, TEMPLATES, wordCount, type Desk } from '../data/desk'
import { DeskStore } from '../data/deskStore'
import { EMPTY_ROUTE, formatRoute, parseRoute } from '../router'
import type { Book } from '../types/book'
import type { Excerpt } from '../types/excerpt'

const book = (id: string, o: Partial<Book> = {}): Book => ({ id, type: 'book', title: 'Sách mẫu', authors: [{ family: 'Trần', given: 'Văn A' }], year: 2001, publisher: 'NXB Thử', place: 'Hà Nội', language: 'vi', holdings: [], createdAt: '', updatedAt: '', ...o }) as unknown as Book
const ex = (id: string, bookId: string, text: string, o: Partial<Excerpt> = {}): Excerpt => ({ id, bookId, text, page: '12', createdAt: '', updatedAt: '', papers: ['p'], ...o }) as Excerpt
const desk = (o: Partial<Desk> = {}): Desk => ({ ...emptyDesk('p', 'Bài thử'), ...o })
const A = book('a')
const B = book('b', { title: 'Sách khác', authors: [{ family: 'Lê', given: 'Thị B' }] as Book['authors'], year: 2010 })
const books = new Map([A, B].map((b) => [b.id, b]))

describe('dàn ý', () => {
  it('nhận số, La Mã, chữ cái, thụt dòng, gạch đầu dòng', () => {
    const x = parseOutline('1. Mở đầu\n- ý một\n- ý hai\n2. Nội dung\n2.1. Phần nhỏ\n2.1.1 Nhỏ nữa\n3. Kết luận')
    expect(x.map((s) => [s.level, s.title])).toEqual([[1, 'Mở đầu'], [1, 'Nội dung'], [2, 'Phần nhỏ'], [3, 'Nhỏ nữa'], [1, 'Kết luận']])
    expect(x[0].note).toBe('ý một\ný hai')
    expect(parseOutline('I. Một\n1. Hai\na) Ba\nII. Bốn').map((s) => s.level)).toEqual([1, 2, 3, 1])
    expect(parseOutline('Một\n  Hai\n    Ba\nBốn').map((s) => s.level)).toEqual([1, 2, 3, 1])
    expect(parseOutline('# Một\n## Hai').map((s) => s.level)).toEqual([1, 2])
    // Năm ở đầu dòng không phải số đề mục
    expect(parseOutline('1986 và Đổi mới').map((s) => s.title)).toEqual(['1986 và Đổi mới'])
    expect(parseOutline(' \n')).toEqual([])
    for (const t of TEMPLATES) expect(parseOutline(t.outline).length).toBeGreaterThan(3)
  })
  it('đánh số', () => {
    expect(headNumbers([1, 2, 2, 3, 1, 2].map((level) => ({ level: level as 1 | 2 | 3 })))).toEqual(['1.', '1.1.', '1.2.', '1.2.1.', '2.', '2.1.'])
    expect(headNumbers([{ level: 2 }, { level: 1 }])).toHaveLength(2)
  })
})

describe('dẫn nguồn', () => {
  it('mã không trùng, đọc được trang', () => {
    const one = keyFor(desk(), A)
    const two = keyFor(one.desk, book('a2'))
    expect(two.key).not.toBe(one.key)
    expect(keyFor(two.desk, A).key).toBe(one.key)
    expect(citesIn('x [@tran2001sach, tr. 12–15] y [@a1, p. 3; @b2]')).toEqual([{ key: 'tran2001sach', page: '12–15' }, { key: 'a1', page: '3' }, { key: 'b2' }])
    expect(citesIn(quoteToken('k', ex('1', 'a', 'câu', { pageSource: 'ebook' })))).toEqual([{ key: 'k', page: '12', pageSource: 'ebook' }])
    expect(citesIn(quoteToken('k', ex('1', 'a', 'câu', { page: undefined })))).toEqual([{ key: 'k' }])
  })
  it('đếm từ không tính mã, đổi ngoặc kép', () => {
    expect(wordCount('Con người [@tran2001sach, tr. 12] là gì?')).toBe(4)
    expect(curly('Ông nói "tự do" và ("thế")')).toBe('Ông nói “tự do” và (“thế”)')
  })
  it('xuất đúng kiểu, đúng danh mục, không lọt HTML', () => {
    const { key: ka, desk: d1 } = keyFor(desk(), A)
    const { key: kb, desk: d2 } = keyFor(d1, B)
    const d = { ...d2, abstract: 'Ngắn', keywords: 'một', sections: [{ ...newSection('Mở <b>đầu'), text: `Câu *nghiêng* [@${ka}, tr. 5] <script>\n\nHai nguồn [@${ka}, tr. 5; @${kb}].` }, { ...newSection('Hai', 2), text: 'Mất [@khongco]' }] }
    const vn = exportDesk(d, { style: 'vn', numbered: false, books: ['a', 'b'] }, books)
    expect(vn.text).toContain('(Trần, 2001, tr. 5)')
    expect(vn.text).toContain('(Trần, 2001, tr. 5; Lê, 2010)')
    expect(vn.text).toContain('1.1. Hai')
    expect(vn.text).toContain('[thiếu nguồn: khongco]')
    expect(vn.html).toContain('<i>nghiêng</i>')
    expect(vn.html).not.toContain('<script>')
    expect(vn.html).not.toContain('<b>đầu')
    const n = exportDesk(d, { style: 'vn', numbered: true, books: [] }, books)
    expect(n.text).toMatch(/\[\d, tr\. 5; \d\]/)
    const apa = exportDesk({ ...d, heads: false }, { style: 'apa', numbered: true, books: [] }, books)
    expect(apa.text).toContain('References')
    expect(apa.text).toContain('p. 5')
    expect(apa.text).not.toContain('1.1.')
    const only = { ...d, sections: [{ ...newSection('x'), text: `[@${ka}]` }] }
    expect(exportDesk(only, { style: 'vn', numbered: false, books: ['b'] }, books).text).not.toContain('Sách khác')
    expect(exportDesk(only, { style: 'vn', numbered: false, books: ['b'] }, books, true).text).toContain('Sách khác')
    expect(citedBooks(d)).toEqual(['a', 'b'])
  })
})

describe('soát', () => {
  it('nhận trích dẫn đã dùng, bị sửa chữ', () => {
    const e = ex('1', 'a', 'Con người làm ra lịch sử của chính mình trong điều kiện có sẵn')
    const s = (text: string) => desk({ sections: [{ ...newSection('x'), id: 's', text }] })
    expect(quoteUse(e, s('… “Con người  làm ra lịch sử của chính mình trong điều kiện có sẵn” …'))).toEqual({ section: 's', exact: true })
    expect(quoteUse(e, s('“Con người làm ra lịch sử của họ”'))).toBeNull()
    expect(quoteUse(e, s('“Con người làm ra lịch sử của chính họ”'))).toEqual({ section: 's', exact: false })
    expect(quoteUse(e, s(''))).toBeNull()
  })
  it('báo mục trống, vượt số từ, sách thiếu', () => {
    const { key, desk: d } = keyFor(desk({ limit: 3 }), A)
    const c = checkDesk({ ...d, sections: [{ ...newSection('Một'), text: `một hai ba bốn “câu” [@${key}] và [@la]` }, newSection('Hai')] }, { style: 'vn', books: ['b'] }, books, [])
    const t = c.map((x) => x.text).join('\n')
    expect(t).toContain('vượt giới hạn')
    expect(t).toContain('“2. Hai” chưa viết')
    expect(t).toContain('chưa có trong danh mục')
    expect(t).toContain('chưa ghi số trang')
    expect(t).toContain('la')
    expect(c[0].level).toBe('error')
  })
  it('hạn nộp theo ngày trên máy', () => {
    const now = new Date(2026, 11, 23, 23, 59)
    expect(daysLeft('2026-12-24', now)).toBe(1)
    expect(daysLeft('2026-12-23', now)).toBe(0)
    expect(daysLeft('2027-01-02', now)).toBe(10)
    expect([-2, 0, 1, 5].map(dueText)).toEqual(['quá hạn 2 ngày', 'hạn hôm nay', 'hạn ngày mai', 'còn 5 ngày'])
  })
})

describe('gộp hai máy', () => {
  const s = (id: string, text: string, o = {}) => ({ id, title: id, level: 1 as const, text, ...o })
  it('mỗi máy sửa một mục, thêm, xóa, đổi thứ tự', () => {
    const base = desk({ sections: [s('1', 'a'), s('2', 'b'), s('3', 'c')] })
    const mine = { ...base, sections: [s('1', 'a sửa'), s('2', 'b'), s('4', 'mới')], deadline: '2027-01-01' }
    const theirs = { ...base, sections: [s('3', 'c'), s('1', 'a'), s('2', 'b sửa'), s('5', 'kia')], venue: 'Nơi' }
    const m = mergeDesk(base, mine, theirs)
    const by = Object.fromEntries(m.sections.map((x) => [x.id, x.text]))
    expect(by).toEqual({ 1: 'a sửa', 2: 'b sửa', 4: 'mới', 5: 'kia' })
    expect(m).toMatchObject({ deadline: '2027-01-01', venue: 'Nơi' })
  })
  it('cùng sửa một đoạn thì giữ cả hai', () => {
    const t = mergeText('gốc', 'của tôi', 'của máy kia')
    expect(t).toContain('của tôi')
    expect(t).toContain('của máy kia')
    expect(mergeText('gốc', 'gốc thêm', 'gốc')).toBe('gốc thêm')
    expect(mergeText('gốc', '', 'gốc')).toBe('')
    const base = desk({ sections: [s('1', 'a')] })
    expect(mergeDesk(base, { ...base, sections: [] }, { ...base, sections: [s('1', 'a viết thêm')] }).sections[0].text).toBe('a viết thêm')
    expect(mergeDesk(base, { ...base, sections: [] }, base).sections).toEqual([])
  })
  it('hai máy đặt cùng mã cho hai cuốn', () => {
    const base = desk({ sections: [s('1', '')] })
    const m = mergeDesk(base, { ...base, keys: { k: 'a' }, sections: [s('1', 'x [@k, tr. 1]')] }, { ...base, keys: { k: 'b' }, sections: [s('1', ''), s('2', 'y [@k]')] })
    expect(citedBooks(m).sort()).toEqual(['a', 'b'])
    expect(m.keys.k).toBe('b')
  })
})

describe('tệp và địa chỉ', () => {
  it('tệp thiếu trường vẫn đọc được', () => {
    expect(readDesk({ sections: [{ id: '1' }, null] }, 'p')).toMatchObject({ status: 'idea', sections: [{ id: '1', title: '', text: '', level: 1 }] })
    expect(readDesk('x', 'p')).toBeNull()
  })
  it('địa chỉ', () => {
    expect(parseRoute('#/ban-viet/dm-1')).toMatchObject({ page: 'desk', desk: 'dm-1' })
    expect(formatRoute({ ...EMPTY_ROUTE, page: 'desk', desk: 'dm-1' })).toBe('#/ban-viet/dm-1')
    expect(formatRoute(parseRoute('#/ban-viet'))).toBe('#/ban-viet')
  })
})

describe('kho', () => {
  const files = new Map<string, { sha: string; body: string }>()
  let n = 0
  let down = false
  const put = (id: string, d: Desk) => files.set(`ban-viet-${id}.json`, { sha: `s${++n}`, body: JSON.stringify(d) })
  const got = (id: string) => JSON.parse(files.get(`ban-viet-${id}.json`)!.body) as Desk
  const b64 = (s: string) => Buffer.from(s, 'utf8').toString('base64')
  const mem = new Map<string, string>()
  beforeEach(() => {
    files.clear()
    mem.clear()
    down = false
    vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k), key: (i: number) => [...mem.keys()][i] ?? null, get length() { return mem.size } })
    vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
      if (down) throw new TypeError('mất mạng')
      const name = new URL(url).pathname.split('/config')[1]?.replace(/^\//, '')
      if (!name) return Response.json([...files].map(([name, f]) => ({ name, sha: f.sha })))
      const f = files.get(name)
      if (!init.method) return f ? Response.json({ sha: f.sha, content: b64(f.body), encoding: 'base64' }) : new Response('{}', { status: 404 })
      const body = JSON.parse(init.body as string)
      if ((f?.sha ?? undefined) !== body.sha) return new Response('{}', { status: f && !body.sha ? 422 : 409 })
      if (init.method === 'DELETE') files.delete(name)
      else files.set(name, { sha: `s${++n}`, body: Buffer.from(body.content, 'base64').toString('utf8') })
      return Response.json({ content: { sha: files.get(name)?.sha } })
    })
  })
  afterEach(() => vi.unstubAllGlobals())
  const cfg = { owner: 'o', repo: 'r', token: 't' }
  const text = (t: string) => (d: Desk): Desk => ({ ...d, sections: [{ id: '1', title: 'x', level: 1, text: t }] })

  it('ghi, đọc lại, xóa', async () => {
    const st = new DeskStore(cfg)
    await st.load()
    st.update('p', 'Bài', text('chữ Việt'))
    expect(st.get().state).toBe('waiting')
    await st.flush()
    expect(got('p').sections[0].text).toBe('chữ Việt')
    expect(st.get().state).toBe('saved')
    mem.clear()
    const other = new DeskStore(cfg)
    await other.load()
    expect(other.get().desks.get('p')?.sections[0].text).toBe('chữ Việt')
    other.remove('p')
    await other.flush()
    expect(files.size).toBe(0)
    await st.load(true)
    expect(st.get().desks.size).toBe(0)
  })
  it('hai máy cùng ghi: không mất chữ', async () => {
    const st = new DeskStore(cfg)
    await st.load()
    st.update('p', 'Bài', text('gốc'))
    await st.flush()
    put('p', { ...got('p'), venue: 'Hội thảo', sections: [...got('p').sections, { id: '2', title: 'y', level: 1, text: 'máy kia' }] })
    st.update('p', 'Bài', (d) => ({ ...d, sections: d.sections.map((s) => ({ ...s, text: 'gốc thêm' })) }))
    await st.flush()
    expect(got('p')).toMatchObject({ venue: 'Hội thảo', sections: [{ text: 'gốc thêm' }, { text: 'máy kia' }] })
    expect(st.get().desks.get('p')?.sections).toHaveLength(2)
  })
  it('mất mạng: giữ trên máy, mở lại vẫn còn và ghi tiếp', async () => {
    const st = new DeskStore(cfg)
    await st.load()
    down = true
    st.update('p', 'Bài', text('viết trên xe'))
    await st.flush()
    expect(st.get().state).toBe('failed')
    const again = new DeskStore(cfg)
    expect(again.get().desks.get('p')?.sections[0].text).toBe('viết trên xe')
    expect(again.get().state).toBe('waiting')
    down = false
    await again.load()
    await again.flush()
    expect(got('p').sections[0].text).toBe('viết trên xe')
  })
  it('gõ tiếp trong lúc đang ghi vẫn được ghi sau', async () => {
    const st = new DeskStore(cfg)
    await st.load()
    st.update('p', 'Bài', text('một'))
    const w = st.flush()
    st.update('p', 'Bài', text('một hai'))
    await w
    await st.flush()
    expect(got('p').sections[0].text).toBe('một hai')
  })
  it('máy khác xóa bài khi máy này còn chữ chưa ghi: giữ lại', async () => {
    const st = new DeskStore(cfg)
    await st.load()
    st.update('p', 'Bài', text('một'))
    await st.flush()
    files.clear()
    st.update('p', 'Bài', text('một hai'))
    await st.flush()
    expect(got('p').sections[0].text).toBe('một hai')
  })
})
