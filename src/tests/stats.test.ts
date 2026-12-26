import { describe, expect, test } from 'vitest'
import { computeStats } from '../search/stats'
import { researchState, researchStats } from '../search/researchStats'
import { scanTextId } from '../data/textId'
import type { Book } from '../types/book'

const b = (id: string, holdings: Book['holdings'], status: Book['status'] = 'owned'): Book => ({
  id, title: id, type: 'book', holdings, status, authors: [{ literal: 'Tác giả' }],
  publisher: 'NXB', pages: 100, year: 2020, categories: ['example'],
  createdAt: '2026-01-01T00:00:00Z', updatedAt: '',
})
describe('thống kê thư viện', () => {
  test('ebook không cần vị trí kệ, bản giấy thiếu vị trí vẫn cần bổ sung', () => {
    const books = [b('ebook', [{ kind: 'ebook', format: 'pdf', storage: 'gdrive' }]), b('print', [{ kind: 'print' }])]
    const stats = computeStats(books)
    expect(stats.totals.complete).toBe(1)
    expect(stats.shelfCoverage).toEqual({ count: 0, total: 1 })
    expect(stats.needsWork.map((r) => r.book.id)).toEqual(['print'])
  })
  test('các bản giấy được cộng vào đúng kệ; biểu ghi không có ebook không bị gán ebook-only', () => {
    const stats = computeStats([b('print', [{ kind: 'print', copies: 2, location: 'A' }, { kind: 'print', copies: 3, location: 'B' }]), b('none', [])])
    expect(stats.totals.copies).toBe(5)
    expect(stats.shelves.map((r) => [r.key, r.count, r.extra])).toEqual([['A', 1, '2'], ['B', 1, '3']])
    expect(stats.formats.find((r) => r.key === 'no-format')?.count).toBe(1)
  })
  test('kho chữ ưu tiên trên metadata, phân nhóm độc quyền và bỏ qua wishlist', () => {
    const native = b('native', [{ kind: 'ebook', format: 'pdf', storage: 'gdrive', fileId: 'n', textLayer: 'native' }, { kind: 'ebook', format: 'pdf', storage: 'gdrive', textLayer: 'none' }])
    const print = b('print', [{ kind: 'print' }])
    const image = b('image', [{ kind: 'ebook', format: 'pdf', storage: 'gdrive', textLayer: 'none' }])
    expect(researchState(native, new Set())).toBe('readable')
    expect(researchState(native, new Set(['n']))).toBe('indexed')
    expect(researchState(print, new Set([scanTextId(print.id)]))).toBe('indexed')
    const groups = researchStats([native, print, image, b('wish', [], 'wishlist')], new Set(['n']))
    expect(groups.indexed.map((b) => b.id)).toEqual(['native'])
    expect(groups.print.map((b) => b.id)).toEqual(['print'])
    expect(groups.image.map((b) => b.id)).toEqual(['image'])
    expect(Object.values(groups).flat()).toHaveLength(3)
  })
})
