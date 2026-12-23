// Kiểm tra một cuốn định mua đã có trong thư viện chưa: theo ISBN, rồi theo nhan đề.
import type { Book } from '../types/book'
import { isbn13Of } from './isbn'
import { relationText, relationTitle } from './editions'

export const findAllByIsbn = (books: Book[], isbn13: string) => books.filter((b) => isbn13Of(b) === isbn13)
// Bản ghi nhập hàng loạt có thể chỉ có ISBN-10, nên so theo ISBN đã đổi về 13 số.
export const findByIsbn = (books: Book[], isbn13: string) => books.find((b) => isbn13Of(b) === isbn13)

export type Have = 'print' | 'ebook' | 'wish' | 'lost'
/** Cuốn này đang ở tình trạng nào, xét theo việc có nên mua thêm không. */
export const haveOf = (b: Book): Have =>
  b.status === 'wishlist' ? 'wish' : b.status === 'lost' ? 'lost' : b.holdings.some((h) => h.kind === 'print') ? 'print' : 'ebook'

export const shelfOf = (b: Book) => b.holdings.flatMap((h) => (h.kind === 'print' && h.location ? [h.location] : []))[0]

/** "Nhà giả kim (Tái bản 2020)" → "nha gia kim" */
const bare = (t: string) => relationTitle(t.replace(/[([][^)\]]*[)\]]/g, ' '))
const wordCount = (s: string) => s.split(' ').length

/**
 * Các cuốn có thể là cùng tác phẩm với một nhan đề tra được trên mạng. Dùng khi mã vạch không khớp,
 * vì phần lớn sách giấy trong thư viện chưa ghi ISBN. Chỉ là gợi ý để người dùng tự so.
 */
export function maybeSame(books: Book[], title: string, limit = 6): Book[] {
  const want = bare(title)
  if (!want) return []
  const score = (b: Book) => {
    const t = bare(b.title)
    const full = b.subtitle ? `${t} ${relationText(b.subtitle)}` : t
    const orig = b.originalTitle ? bare(b.originalTitle) : ''
    if (t === want || full === want || orig === want) return 3
    // Một bên có thêm phụ đề: chỉ nhận khi phần chung đủ dài để không bắt nhầm ("Triết học", "Lịch sử").
    for (const [a, c] of [[want, t], [want, full], [t, want], [orig, want], [want, orig]])
      if (a && c.startsWith(`${a} `) && wordCount(a) >= 3) return 1
    return 0
  }
  return books
    .map((b) => [score(b), b] as const)
    .filter(([s]) => s > 0)
    .sort((a, b) => b[0] - a[0])
    .slice(0, limit)
    .map(([, b]) => b)
}

export const printsWithoutIsbn = (books: Book[]) => books.filter((b) => haveOf(b) === 'print' && !isbn13Of(b)).length
