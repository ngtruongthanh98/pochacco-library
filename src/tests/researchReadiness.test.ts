import { describe, expect, test } from 'vitest'
import { monthBoundaries, monthlyResearch, researchOverview } from '../search/researchReadiness'
import type { Book } from '../types/book'
import type { Excerpt } from '../types/excerpt'
import type { RefList } from '../data/refLists'

const book = (id: string, title: string, holdings: Book['holdings'] = [], status: Book['status'] = 'owned'): Book => ({ id, title, holdings, status, type: 'book', createdAt: '', updatedAt: '' })
const ebook = (fileId: string): Book['holdings'][number] => ({ kind: 'ebook', format: 'pdf', storage: 'gdrive', fileId, textLayer: 'native' })
const excerpt = (id: string, bookId: string, p: Partial<Excerpt> = {}): Excerpt => ({ id, bookId, text: 'Đoạn trích', createdAt: '', updatedAt: '', ...p })
describe('mức độ phục vụ nghiên cứu', () => {
  test('đếm sách đã trích duy nhất và không đếm sách ngoài phạm vi hoặc wishlist', () => {
    const books = [book('a', 'Triết học trí tuệ nhân tạo', [ebook('f')]), book('b', 'Sách khác'), book('wish', 'Trí tuệ nhân tạo', [], 'wishlist')]
    const e = [excerpt('1', 'a', { page: '3', check: { by: 'me', at: '2026-12-01' } }), excerpt('2', 'a'), excerpt('3', 'missing'), excerpt('4', 'wish')]
    const a = researchOverview(books, e, new Set(['f']), [], [])
    expect(a.total).toBe(2)
    expect(a.saved.length).toBe(2)
    expect(a.citedBooks.map((x) => x.id)).toEqual(['a'])
    expect(a.checked.length).toBe(1)
    expect(a.withPage).toBe(1)
    expect(a.indexed.size).toBe(1)
  })
  test('danh mục đếm sách được gắn thực tế; từ khóa có ranh giới và trích dẫn chủ đề riêng', () => {
    const books = [book('a', 'Trí tuệ nhân tạo'), book('b', 'Aids'), book('c', 'Sách khác'), book('d', 'AI')]
    const list: RefList = { id: 'l', name: 'Luận án', books: ['a'], style: 'vn', numbered: false, createdAt: '', updatedAt: '' }
    const a = researchOverview(books, [excerpt('1', 'a'), excerpt('2', 'c', { topics: ['Trí tuệ nhân tạo'], papers: ['l'] }), excerpt('3', 'd')], new Set(), [list], [{ id: 'ai', name: 'AI', terms: ['trí tuệ nhân tạo', 'AI'] }])
    expect(a.papers[0].count).toBe(2)
    expect(a.papers[0].quotes).toBe(1)
    expect(a.suggested[0].books.map((x) => x.id)).toEqual(['a', 'c', 'd'])
    expect(a.suggested[0].quotes).toBe(1)
    expect(a.suggested[0].quoted).toBe(3)
  })
  test('lịch sử không đếm mốc nền, bản trùng, sách nhiều tệp hoặc xuất hiện lại', () => {
    const books = [book('a', 'A', [ebook('f1'), ebook('f2')]), book('b', 'B'), book('c', 'C', [ebook('f3')])]
    const ranges = [
      { month: '2026-09', ids: new Set(['f1']) },
      { month: '2026-10', ids: new Set(['f1', 'f2', 'scan-b', 'unlinked']) },
      { month: '2026-11', ids: new Set(['f2', 'f3']) },
      { month: '2026-12', ids: new Set(['f1', 'f2', 'scan-b', 'f3']) },
    ]
    const months = monthlyResearch(books, ranges)
    expect(months.map((m) => [m.books, m.files, m.total])).toEqual([[1,2,2], [1,1,2], [0,0,3]])
  })
  test('chốt tháng theo UTC+7, gồm cả tháng hiện tại và mốc nền', () => {
    const m = monthBoundaries(new Date('2026-12-31T18:00:00Z'))
    expect(m.length).toBe(13)
    expect(m[0].month).toBe('2026-01')
    expect(m[11].month).toBe('2026-12')
    expect(m[11].until).toBe('2026-12-31T16:59:59.999Z')
    expect(m[12].month).toBe('2027-01')
  })
})
