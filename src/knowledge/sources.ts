import type { Book, EbookHolding } from '../types/book'
import type { SourceRef } from './types'

/** Tên tập như trên bìa: 'M25 I' → "C. Mác và Ph. Ăngghen Toàn tập - Tập 25 - Phần I" */
export const volumeTitle = (vol: string) => {
  const [n, part] = vol.slice(1).split(' ')
  return `${vol[0] === 'M' ? 'C. Mác và Ph. Ăngghen' : 'V.I. Lênin'} Toàn tập - Tập ${n}${part ? ` - Phần ${part}` : ''}`
}
/** Các tập mà số ở đầu trang của tệp điện tử lệch so với sách in và mục lục. */
const SHIFTED = new Set(['M3', 'M23', 'M42'])

export type SourceHit = { vol: string; place: string; pages: string; pdf: number; shifted: boolean; book?: Book; /** Vị trí tệp PDF trong danh sách bản của cuốn sách; -1 là không có */ at: number; fileId?: string }
export const sourcesOf = (refs: SourceRef[], books: Book[]): SourceHit[] =>
  refs.map(([v, place, pages, pdf]) => {
    const vol = volumeTitle(v)
    const book = books.find((b) => b.title === vol && b.status !== 'wishlist')
    const at = book ? book.holdings.findIndex((h) => h.kind === 'ebook' && h.format === 'pdf' && !!h.fileId) : -1
    return { vol, place, pages, pdf, shifted: SHIFTED.has(v), book, at, fileId: at >= 0 ? (book!.holdings[at] as EbookHolding).fileId : undefined }
  })
