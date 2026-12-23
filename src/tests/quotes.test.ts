import { describe, expect, it } from 'vitest'
import type { BookText } from '../data/pdfText'
import { diffWords, locateQuote, samePage } from '../data/quoteCheck'
import { exportQuotes, inTextPage, quoteProblems } from '../data/quoteExport'
import { formatRoute, parseRoute } from '../router'
import { relatedQuotes, suggestTopics, thinTopics, topicMatrix, topicPairs } from '../search/quoteInsights'
import type { Book } from '../types/book'
import type { Excerpt } from '../types/excerpt'

const text: BookText = {
  text: 'Trang đầu nói về con mèo nằm trên hiên nhà và chờ mưa tạnh.\fSang trang hai, người thợ mộc đẽo khúc gỗ lớn thành chiếc thuyền nhỏ để qua sông. Rồi ông nghỉ.',
  pages: [[1, 11], [2, 12]],
} as BookText
const ex = (id: string, o: Partial<Excerpt> = {}): Excerpt => ({ id, bookId: 'b1', text: 'x', createdAt: '2026-01-01T00:00:00.000Z', ...o }) as Excerpt
const book = { id: 'b1', title: 'Sách thử', authors: [{ family: 'Marx', given: 'Karl' }], year: 1995, publisher: 'NXB Thử', place: 'Hà Nội', holdings: [], type: 'book', language: 'vi' } as unknown as Book

describe('đối chiếu trích dẫn', () => {
  it('đúng từng chữ thì khớp, bỏ qua dấu câu và chữ hoa', () => {
    expect(locateQuote(text, 'Người thợ mộc, đẽo khúc gỗ lớn')).toMatchObject({ state: 'exact', page: '12', pageSource: 'print', nth: 2 })
  })
  it('sai một dấu cũng không được coi là khớp, và chỉ ra chữ lệch', () => {
    const r = locateQuote(text, 'người thợ mộc đẽo khúc gỗ lợn thành chiếc thuyền nhỏ để qua sông')
    expect(r.state).toBe('near')
    if (r.state === 'near') expect(r.diff).toEqual([{ mine: 'lợn', book: 'lớn' }])
  })
  it('lược bớt bằng […] thì từng phần phải khớp', () => {
    expect(locateQuote(text, 'con mèo nằm trên hiên nhà […] người thợ mộc đẽo khúc gỗ')).toMatchObject({ state: 'exact', page: '11-12' })
    expect(locateQuote(text, 'con mèo nằm trên hiên nhà […] người thợ rèn đẽo khúc gỗ').state).not.toBe('exact')
  })
  it('không có trong sách', () => expect(locateQuote(text, 'vũ trụ giãn nở mãi mãi không ngừng theo mọi hướng')).toEqual({ state: 'none' }))
  it('so từng chữ', () => expect(diffWords(['a', 'b', 'c'], ['a', 'c', 'd'])).toEqual([{ mine: 'b', book: '' }, { mine: '', book: 'd' }]))
  it('so số trang', () => {
    expect(samePage({ page: '45–46' }, { page: '45-46', pageSource: 'print' })).toBe(true)
    expect(samePage({ page: '45' }, { page: '46', pageSource: 'print' })).toBe(false)
  })
})

describe('xuất trích dẫn', () => {
  it('dẫn trong bài kèm số trang theo từng kiểu', () => {
    const e = { page: '45-46' }
    expect(inTextPage(book, 'vn', e)).toBe('(Marx, 1995, tr. 45–46)')
    expect(inTextPage(book, 'apa', e)).toBe('(Marx, 1995, pp. 45–46)')
    expect(inTextPage(book, 'chicago', e)).toBe('(Marx 1995, 45–46)')
    expect(inTextPage(book, 'mla', { page: '45' })).toBe('(Marx 45)')
    expect(inTextPage(book, 'vn', e, 3)).toBe('[3, tr. 45–46]')
    expect(inTextPage(book, 'vn', { page: '9', pageSource: 'ebook' })).toBe('(Marx, 1995, tr. 9 của tệp PDF)')
  })
  it('có tài liệu tham khảo, thoát ký tự HTML, ghi rõ chưa đối chiếu', () => {
    const out = exportQuotes('Bài', [{ title: 'A', list: [ex('1', { text: 'a < b', page: '5' })] }], new Map([['b1', book]]), { style: 'vn' })
    expect(out.html).toContain('a &lt; b')
    expect(out.text).toContain('chưa đối chiếu với sách')
    expect(out.text).toContain('Tài liệu tham khảo')
  })
  it('nêu chỗ cần xử lý', () => {
    const p = quoteProblems([ex('1'), ex('2', { page: '3', pageSource: 'ebook', check: { by: 'me', at: '' } })], new Map([['b1', book]]))
    expect(p.map((x) => [x.key, x.ids])).toEqual([['page', ['1']], ['pdf', ['2']], ['check', ['1']]])
  })
})

describe('liên hệ giữa các trích dẫn', () => {
  const all = [
    ex('1', { topics: ['Tha hóa', 'Lao động'], role: 'dinh-nghia', text: 'người thợ dệt ngồi bên khung cửi cả ngày' }),
    ex('2', { bookId: 'b2', topics: ['tha hóa'], text: 'chiếc khung cửi cũ và người thợ dệt già' }),
    ex('3', { bookId: 'b2', topics: ['Sáng tạo'], text: 'mưa rơi ngoài hiên' }),
  ]
  it('đếm theo sách, không phân biệt hoa thường', () => {
    const m = topicMatrix(all)
    expect([m.count('Tha hóa', 'b1'), m.count('Tha hóa', 'b2'), m.count('Lao động', 'b2')]).toEqual([1, 1, 0])
  })
  it('cặp chủ đề và chủ đề mỏng', () => {
    expect(topicPairs(all)).toEqual([{ a: 'Lao động', b: 'Tha hóa', n: 1 }])
    const thin = thinTopics(all)
    expect(thin.find((t) => t.topic === 'Tha hóa')).toMatchObject({ books: 2, missing: ['phan-bien'] })
    expect(thin.find((t) => t.topic === 'Sáng tạo')).toMatchObject({ books: 1, missing: [] })
  })
  it('chỉ ghép hai cuốn khác nhau có chung cụm từ', () => {
    const r = relatedQuotes(all)
    expect(r.map((x) => [x.a.id, x.b.id])).toEqual([['1', '2']])
    expect(r[0].shared).toContain('khung cửi')
  })
  it('gợi ý chủ đề dùng lại cách viết đã có', () => {
    expect(suggestTopics('Bàn về sự tha hóa của lao động trong nhà máy', ['tha hóa'])).toEqual(expect.arrayContaining(['tha hóa', 'Lao động']))
    expect(suggestTopics('một đoạn không liên quan gì tới đâu cả', ['tha hóa'])).toEqual([])
  })
})

it('địa chỉ giữ bài viết và chủ đề', () => {
  const h = '#/trich-dan?chu-de=Tha+h%C3%B3a&bai=dm-1'
  expect(formatRoute(parseRoute(h))).toBe(h)
})
