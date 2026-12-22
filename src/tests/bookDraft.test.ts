import { describe, expect, test } from 'vitest'
import { build, EMPTY, findDuplicates, joinList, splitList, toFields } from '../data/bookDraft'
import { namesToText, parseNames } from '../data/names'
import type { Book, EbookHolding } from '../types/book'

const ebook: EbookHolding = { kind: 'ebook', format: 'pdf', storage: 'gdrive', fileId: 'x' }
const book = (p: Partial<Book> = {}): Book => ({
  id: '01A', type: 'book', title: 'Tư bản', holdings: [ebook], status: 'owned', source: 'import', createdAt: '2026-01-01', updatedAt: '2026-01-01', ...p,
})
const save = (b: Book, change: Partial<ReturnType<typeof toFields>> = {}, hasPrint = false) => {
  const r = build({ ...toFields(b), ...change }, b.categories ?? [], b, b.holdings.filter((h): h is EbookHolding => h.kind === 'ebook'), hasPrint)
  if ('error' in r) throw new Error(r.error)
  return r.book
}

describe('mở ra lưu lại không làm đổi dữ liệu', () => {
  const tricky = book({
    subjects: ['Khiếu nại, tố cáo', 'Pháp luật'],
    tags: ['Privet, Rossiya!'],
    editors: [{ literal: 'Bộ Văn hóa, Thể thao và Du lịch' }, { family: 'Kant', given: 'Immanuel' }],
    isbn13: '9786041234567', // sai số kiểm tra, in sai trên sách
    coverPrice: 0.35,
    notes: 'có dấu cách cuối ',
  })
  test('chỉ đổi ngày sửa', () => {
    const { updatedAt: _, ...a } = save(tricky)
    const { updatedAt: __, ...b } = tricky
    expect(a).toEqual(b)
  })
  test('sửa một ô thì các ô khác giữ nguyên', () => {
    const r = save(tricky, { year: '2020' })
    expect(r.year).toBe(2020)
    expect(r.subjects).toEqual(tricky.subjects)
    expect(r.editors).toEqual(tricky.editors)
    expect(r.language).toBeUndefined()
  })
  test('ISBN mới gõ vẫn phải đúng số kiểm tra', () => {
    expect(() => save(tricky, { isbn: '9786041234568' })).toThrow('ISBN-13')
  })
})

describe('danh sách và tên có dấu phẩy', () => {
  test.each([[['a', 'b']], [['Khiếu nại, tố cáo']], [['Khiếu nại, tố cáo', 'Luật']]])('%j', (xs) => {
    expect(splitList(joinList(xs))).toEqual(xs)
  })
  test('tên cơ quan', () => {
    const ns = [{ literal: 'Bộ Văn hóa, Thể thao và Du lịch' }, { literal: 'Thích Minh Châu' }, { family: 'Marx', given: 'Karl' }]
    expect(parseNames(namesToText(ns))).toEqual(ns)
  })
})

describe('cho mượn', () => {
  test('ghi người mượn và hẹn trả', () => {
    const r = save(book(), { status: 'lent', loanTo: 'An', loanDate: '2026-12-01', loanDue: '2027-01-01' })
    expect(r.loan).toEqual({ to: 'An', date: '2026-12-01', due: '2027-01-01' })
  })
  test('trả sách thì bỏ thông tin mượn', () => {
    const r = save(book({ status: 'lent', loan: { to: 'An', date: '2026-12-01' } }), { status: 'owned' })
    expect(r.loan).toBeUndefined()
  })
  test('hẹn trả trước ngày mượn là sai', () => {
    expect(() => save(book(), { status: 'lent', loanTo: 'K', loanDate: '2026-12-10', loanDue: '2026-12-01' })).toThrow('hẹn trả')
  })
})

test('nhận ra sách trùng khi bản cũ chỉ có ISBN-10', () => {
  const old = book({ id: 'old', title: 'Khác tên', isbn10: '0306406152' })
  const r = build({ ...EMPTY, title: 'Mới', isbn: '9780306406157' }, [], undefined, [], true)
  if ('error' in r) throw new Error(r.error)
  expect(findDuplicates(r.book, [old]).map((b) => b.id)).toEqual(['old'])
})
