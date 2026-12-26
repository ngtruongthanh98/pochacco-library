import type { Book } from '../types/book'
import { scanTextId } from '../data/textId'

export type ResearchState = 'indexed' | 'readable' | 'image' | 'unknown' | 'print' | 'none'
export const RESEARCH_LABEL: Record<ResearchState, string> = {
  indexed: 'Có chữ trong kho tra cứu',
  readable: 'Ebook ghi nhận có lớp chữ',
  image: 'Ebook ảnh quét, chưa có chữ',
  unknown: 'Ebook chưa xác nhận lớp chữ',
  print: 'Chỉ có bản giấy',
  none: 'Chưa có bản giấy/ebook',
}

/** Phân loại theo biểu ghi, ưu tiên bản dễ khai thác nhất nếu một cuốn có nhiều tệp. */
export function researchState(book: Book, texts: ReadonlySet<string>): ResearchState {
  const ebooks = book.holdings.filter((h) => h.kind === 'ebook')
  if (texts.has(scanTextId(book.id)) || ebooks.some((h) => !!h.fileId && texts.has(h.fileId))) return 'indexed'
  if (ebooks.some((h) => h.textLayer === 'native' || h.textLayer === 'ocr')) return 'readable'
  if (ebooks.length) return ebooks.every((h) => h.textLayer === 'none') ? 'image' : 'unknown'
  return book.holdings.some((h) => h.kind === 'print') ? 'print' : 'none'
}

export function researchStats(books: Book[], texts: ReadonlySet<string>) {
  const groups: Record<ResearchState, Book[]> = { indexed: [], readable: [], image: [], unknown: [], print: [], none: [] }
  for (const book of books) {
    if (book.status !== 'wishlist') groups[researchState(book, texts)].push(book)
  }
  return groups
}
