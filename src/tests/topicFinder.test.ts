import { describe, expect, test } from 'vitest'
import { analyseTopic, buildTopicIndex, conceptOf, findByTopic, viKey } from '../search/topicFinder'
import type { Book } from '../types/book'

let n = 0
const b = (title: string, p: Partial<Book> = {}): Book => ({ id: `t${++n}`, type: 'book', title, holdings: [], status: 'owned', createdAt: '', updatedAt: '', ...p })
const books = [
  b('Bản thảo kinh tế - triết học năm 1844', { authors: [{ literal: 'C. Mác' }], subjects: ['Tha hoá', 'Lao động'] }),
  b('Labor and Monopoly Capital', { language: 'en' }),
  b('Đạo đức trí tuệ nhân tạo'),
  b('Marketing in the Age of AI'),
  b('Ai lấy miếng pho mát của tôi'),
  b('Lịch sử Việt Nam', { subjects: ['Việt Nam'] }),
  b('Being and Time', { authors: [{ literal: 'Martin Heidegger' }] }),
  ...[1, 2, 3].map((i) => b(`Toàn tập - Tập ${i}`, { series: 'C. Mác và Ph. Ăngghen Toàn tập', seriesNo: i, authors: [{ literal: 'C. Mác' }] })),
  b('Nấu ăn ngon'),
  ...Array.from({ length: 40 }, (_, i) => b(`Truyện ngắn số ${i}`)),
]
const ix = buildTopicIndex(books)
const run = (q: string) => {
  const a = analyseTopic(q, ix)
  const r = findByTopic(a.concepts, ix)
  return { a, r, labels: a.concepts.map((c) => c.label), core: r.core.map((x) => x.book.title), all: [...r.core, ...r.byConcept.flatMap((g) => g.items)].map((x) => x.book.title) }
}

test('chính tả đặt dấu, y và i', () => {
  expect(viKey('Tha hoá')).toBe(viKey('tha hóa'))
  expect(viKey('Mĩ học')).toBe(viKey('mỹ học'))
  expect(viKey('tư bản')).not.toBe(viKey('từ bản'))
})

describe('tìm theo đề tài', () => {
  const x = run('Quan điểm mác-xít về tha hóa lao động trong thời đại AI ở Việt Nam hiện nay')
  test('nhận ra khái niệm, bỏ chữ đệm, đánh dấu khái niệm rộng', () => {
    expect(x.labels).toEqual(expect.arrayContaining(['Tha hóa', 'Lao động', 'Trí tuệ nhân tạo']))
    expect(x.labels.join()).not.toMatch(/quan điểm|hiện nay/i)
    expect(x.a.concepts.find((c) => viKey(c.label) === viKey('Việt Nam'))?.broad).toBe(true)
  })
  test('khớp nhiều khái niệm đứng đầu', () => expect(x.core[0]).toBe('Bản thảo kinh tế - triết học năm 1844'))
  test('sách tiếng Anh qua từ đồng nghĩa', () => expect(x.all).toContain('Labor and Monopoly Capital'))
  test('AI khác "ai"', () => {
    expect(x.all).toContain('Marketing in the Age of AI')
    expect(x.all).not.toContain('Ai lấy miếng pho mát của tôi')
  })
  test('khái niệm rộng không tự kéo sách vào', () => expect(x.all).not.toContain('Lịch sử Việt Nam'))
  test('gõ không dấu', () => expect(run('tha hoa lao dong').core).toContain('Bản thảo kinh tế - triết học năm 1844'))
})

test('các tập của một bộ gộp thành một dòng', () => {
  const { r } = run('Tư tưởng của Marx')
  const set = r.byConcept[0].items.filter((x) => x.book.series)
  expect(set).toHaveLength(1)
  expect(set[0].more).toHaveLength(2)
})
test('nhận họ người nước ngoài và báo người chưa có sách', () => {
  const { a, all } = run('Triết học công nghệ của Heidegger và Andrew Feenberg')
  expect(all).toContain('Being and Time')
  expect(a.missing).toEqual(['Andrew Feenberg'])
})
test('khái niệm gõ thêm dùng từ điển nếu có', () => {
  expect(conceptOf('tha hoá').label).toBe('Tha hóa')
  expect(conceptOf('nấu ăn').forms).toEqual(['nấu ăn'])
})
