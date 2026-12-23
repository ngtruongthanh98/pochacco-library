import { describe, expect, test } from 'vitest'
import { mergeLearned } from '../data/learning'
import { HISTORY } from '../knowledge/history'
import { layout } from '../knowledge/layout'
import { PHILOSOPHY } from '../knowledge/philosophy'
import { QIDS } from '../knowledge/qids'
import { formatRoute, parseRoute } from '../router'
import { booksFor, findWork } from '../search/knowledgeBooks'
import type { Book } from '../types/book'

describe.each([PHILOSOPHY, HISTORY])('dữ liệu chuyên trang $title', (k) => {
  const ids = new Set(k.items.map((i) => i.id))
  test('mã không trùng, dòng có thật, năm hợp lý', () => {
    expect(ids.size).toBe(k.items.length)
    const lanes = new Set(k.lanes.map((l) => l.id))
    for (const i of k.items) {
      expect(lanes.has(i.lane), i.id).toBe(true)
      expect((i.to ?? i.from) >= i.from, i.id).toBe(true)
      expect(i.from >= k.ticks[0] && (i.to ?? i.from) <= 2030, i.id).toBe(true)
      expect(!!i.people?.length || !!i.words?.length, `${i.id} không có cách tìm sách`).toBe(true)
      expect(!!i.ideas?.length || (!!i.why?.length && !!i.how?.length && !!i.then?.length), i.id).toBe(true)
    }
  })
  test('liên kết và mạch trỏ tới mục có thật, không lặp, mục nào cũng có liên kết', () => {
    const seen = new Set<string>()
    for (const [a, b] of k.links) {
      expect(ids.has(a) && ids.has(b), `${a} → ${b}`).toBe(true)
      expect(seen.has(`${a}|${b}`), `${a} → ${b} lặp`).toBe(false)
      seen.add(`${a}|${b}`)
    }
    for (const t of k.threads) for (const [s] of t.steps) expect(ids.has(s), `${t.id}: ${s}`).toBe(true)
    const linked = new Set(k.links.flatMap(([a, b]) => [a, b]))
    expect([...ids].filter((i) => !linked.has(i))).toEqual([])
  })
  test('quan hệ không đi ngược thời gian', () => {
    const at = new Map(k.items.map((i) => [i.id, i]))
    expect(k.links.filter(([a, b]) => at.get(a)!.from > (at.get(b)!.to ?? at.get(b)!.from)).map((l) => l.join(' → '))).toEqual([])
  })
})

describe('ghép sách với mục', () => {
  const bk = (id: string, title: string, o: Partial<Book> = {}) => ({ id, title, type: 'book', holdings: [{ kind: 'print' }], status: 'owned', categories: ['triet-phuong-tay'], ...o }) as unknown as Book
  const au = (s: string) => ({ authors: [{ literal: s }] })
  const books = [
    bk('1', 'Thơ Hàn Mặc Tử', au('Hàn Mặc Tử')),
    bk('2', 'Mặc học'),
    bk('3', 'Phê phán lý tính thuần túy', au('Immanuel Kant')),
    bk('4', 'Triết học Kant', au('Trần Thái Đỉnh')),
    bk('5', 'Tư bản', au('C. Mác')),
    bk('6', 'Giáo trình triết học Mác - Lênin', au('Khoa Triết học Mác')),
    bk('7', 'Người Mạc ở Hải Dương'),
  ]
  const find = (id: string) => booksFor(PHILOSOPHY.items.find((i) => i.id === id)!, books, 'triet-hoc').map((h) => [h.book.id, h.own])
  test('không lẫn người trùng một phần tên', () => expect(find('mac-tu')).toEqual([['2', false]]))
  test('sách của người đó xếp trước sách viết về người đó', () => expect(find('kant')).toEqual([['3', true], ['4', false]]))
  test('tên viết tắt nhận ra được, tên khoa thì không tính là tác giả', () => expect(find('marx')).toEqual([['5', true], ['6', false]]))
  test('tác phẩm có trong tủ', () => {
    const kant = PHILOSOPHY.items.find((i) => i.id === 'kant')!
    expect(findWork('Phê phán lý tính thuần túy', books, booksFor(kant, books, 'triet-hoc'))?.id).toBe('3')
    expect(findWork('Đạo đức học', books, [])).toBeUndefined()
  })
})

test.each([PHILOSOPHY, HISTORY])('sơ đồ $title: không ô nào đè ô nào', (k) => {
  const { placed } = layout(k)
  expect(placed).toHaveLength(k.items.length)
  for (const a of placed) for (const b of placed) if (a !== b && a.y === b.y) expect(a.x + a.w <= b.x || b.x + b.w <= a.x, `${a.item.id} / ${b.item.id}`).toBe(true)
})
test('mục nào cũng có mã Wikidata', () => expect([...PHILOSOPHY.items, ...HISTORY.items].filter((i) => !/^Q\d+$/.test(QIDS[i.id] ?? ''))).toEqual([]))
test('gộp tiến độ học: lần đổi sau thắng', () => {
  expect(mergeLearned({ a: { on: true, at: '1' }, b: { on: true, at: '3' } }, { a: { on: false, at: '2' }, b: { on: false, at: '2' } })).toEqual({ a: { on: false, at: '2' }, b: { on: true, at: '3' } })
})
test('địa chỉ chuyên trang', () => {
  for (const h of ['#/triet-hoc', '#/triet-hoc/kant', '#/lich-su/mach/giu-nuoc', '#/lich-su/on']) expect(formatRoute(parseRoute(h))).toBe(h)
})
