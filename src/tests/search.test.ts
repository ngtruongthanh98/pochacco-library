import { describe, expect, test } from 'vitest'
import { buildIndex } from '../search/searchIndex'
import { parseRoute } from '../router'
import type { Book } from '../types/book'

let n = 0
const b = (title: string, p: Partial<Book> = {}): Book => ({ id: `b${++n}`, type: 'book', title, holdings: [], status: 'owned', createdAt: '', updatedAt: '', ...p })
const books = [
  b('Truyện Kiều', { authors: [{ literal: 'Nguyễn Du' }] }),
  b('Truyền kỳ mạn lục', { authors: [{ literal: 'Nguyễn Dữ' }] }),
  b('Đô thị Việt Nam dưới thời Nguyễn'),
  b('Tư bản'),
  b('Nâng cao tính lý luận trong tư tưởng', { description: 'bản mới' }),
  b('Thơ Hàn Mặc Tử'),
  b('Bàn về Xta-lin'),
  b('Câu chuyện triết học', { isbn13: '9786043654813' }),
  b('Câu truyện triết học', { notes: 'Số đăng ký 846-2007/CXB' }),
  b('Sách cũ', { isbn10: '0306406152' }),
  b('C. Mác toàn tập'),
]
const ix = buildIndex(books)
const find = (q: string) => ix.search(q).map((h) => books.find((x) => x.id === h.id)!.title)

describe('tìm kiếm', () => {
  test('ISBN có gạch, có cách, gõ một phần', () => {
    for (const q of ['978-604-365-481-3', '9786043654813', '604 365 481']) expect(find(q)).toEqual(['Câu chuyện triết học'])
  })
  test('ISBN-13 tìm ra sách chỉ ghi ISBN-10', () => expect(find('978-0-306-40615-7')).toEqual(['Sách cũ']))
  test('đúng dấu đứng trước, không lẫn "dưới"', () => {
    expect(find('Nguyễn Du')[0]).toBe('Truyện Kiều')
    expect(find('Nguyễn Dữ')[0]).toBe('Truyền kỳ mạn lục')
    expect(find('nguyen du').slice(0, 2).sort()).toEqual(['Truyền kỳ mạn lục', 'Truyện Kiều'].sort())
  })
  test('đúng nhan đề đứng đầu', () => expect(find('tư bản')[0]).toBe('Tư bản'))
  test('tên phiên âm khác nhau vẫn ra', () => {
    expect(find('Stalin')).toContain('Bàn về Xta-lin')
    expect(find('Marx')).toContain('C. Mác toàn tập')
    expect(find('Marx')).not.toContain('Thơ Hàn Mặc Tử')
  })
  test('truyện, chuyện', () => {
    expect(find('câu truyện triết học')).toEqual(['Câu truyện triết học', 'Câu chuyện triết học'])
  })
  test('tìm trong ghi chú khi không có ở đâu khác', () => expect(find('846-2007')).toEqual(['Câu truyện triết học']))
  test('gõ dở vẫn ra', () => expect(find('triế')).toContain('Câu chuyện triết học'))
})

test('địa chỉ hỏng không làm sập trang', () => {
  expect(parseRoute('#/tac-gia/%E0%A4%A').person).toBe('%E0%A4%A')
  expect(parseRoute('#/tac-gia/Nguy%E1%BB%85n%20Du').person).toBe('Nguyễn Du')
})
