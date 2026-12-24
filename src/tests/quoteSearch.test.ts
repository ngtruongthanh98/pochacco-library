import { describe, expect, test } from 'vitest'
import { quoteLine } from '../data/quoteExport'
import { roleMatrix } from '../search/quoteInsights'
import { hasPhrase, hasWords, markQuote, quoteQuery } from '../search/quoteSearch'
import type { Book } from '../types/book'
import type { Excerpt } from '../types/excerpt'

const hits = (s: string, q: string) => markQuote(s, quoteQuery(q)).filter((x) => x.hit).map((x) => x.text)

describe('tìm trong trích dẫn', () => {
  test('cụm từ không xét dấu, dấu câu', () => {
    expect(hits('Sự tha hóa, và “Tha hoá” của lao động', 'tha hoa')).toEqual(['tha hóa', 'Tha hoá'])
    expect(hits('Đó là sức lao động, một hàng hóa', 'lao dong mot')).toEqual(['lao động, một'])
    expect(hasPhrase('trong thanh hóa', quoteQuery('tha hóa')!)).toBe(false)
  })
  test('không có cụm liền thì tô từng chữ', () => {
    const s = 'Máy móc thay thế người lao động'
    expect(hasPhrase(s, quoteQuery('lao động máy móc')!)).toBe(false)
    expect(hasWords(s, quoteQuery('lao động máy móc')!)).toBe(true)
    expect(hits(s, 'lao động máy móc')).toEqual(['Máy', 'móc', 'lao', 'động'])
  })
  test('ô tìm trống hay chỉ có dấu', () => expect([quoteQuery(' '), quoteQuery('“')]).toEqual([null, null]))
  test('giữ nguyên toàn bộ chữ của đoạn', () => {
    const s = 'Đẻ trứng vàng: T - H - T’, ΔT và ß.'
    expect(markQuote(s, quoteQuery('trung vang')).map((x) => x.text).join('')).toBe(s)
  })
})

test('chép theo kiểu dẫn nguồn', () => {
  const b = { id: 'b', title: 'Tư bản', year: 2004, authors: [{ family: 'Mác', given: 'C.' }], holdings: [] } as unknown as Book
  expect(quoteLine(b, { text: 'A', page: '10-11' }, 'vn')).toBe('“A” (Mác, 2004, tr. 10–11)')
  expect(quoteLine(b, { text: 'A', page: '10-11' }, 'apa')).toBe('“A” (Mác, 2004, pp. 10–11)')
  expect(quoteLine(undefined, { text: 'A' }, 'vn')).toBe('“A”')
})

test('chủ đề theo vai trò', () => {
  const e = (topics: string[], role?: Excerpt['role']) => ({ id: topics.join(), bookId: 'b', text: '', topics, role, createdAt: '', updatedAt: '' }) as Excerpt
  const m = roleMatrix([e(['Tha hóa', 'lao động'], 'dinh-nghia'), e(['tha hóa'], 'luan-diem'), e(['tha hóa'])])
  expect(m.topics).toEqual(['Tha hóa', 'lao động'])
  expect([m.count('tha hóa', 'dinh-nghia'), m.count('tha hóa', 'luan-diem'), m.count('lao động', 'phan-bien')]).toEqual([1, 1, 0])
})
