import type { Book } from '../types/book'
import { scanTextId } from './textId'

/** Dạng sở hữu, tính từ holdings nên tự cập nhật: thêm bản giấy là cuốn sách rời khỏi "Ebook only". */
export type Format = 'both' | 'print' | 'ebook' | 'none'
export type FormatKey = Exclude<Format, 'none'> | 'hasPrint' | 'hasEbook' | 'scanned'
export type FormatFilter = FormatKey | null

export const formatOf = (b: Book): Format => {
  const p = b.holdings.some((h) => h.kind === 'print')
  const e = b.holdings.some((h) => h.kind === 'ebook')
  return p && e ? 'both' : p ? 'print' : e ? 'ebook' : 'none'
}
export const isEbookOnly = (b: Book) => formatOf(b) === 'ebook'

/**
 * Sách số hóa: chữ được nhận diện theo từng trang, từ sách giấy thật hoặc từ tệp PDF ảnh quét sách gốc.
 * `texts` là mã các tệp trong kho chữ: `scan-<mã sách>` cho ảnh chụp, mã tệp Drive cho PDF. Có ảnh mà chưa có chữ,
 * PDF ghi "đã OCR" mà chưa bóc chữ theo trang, hay PDF gõ lại đều chưa tính.
 */
export const isDigitized = (b: Book, texts: ReadonlySet<string>) =>
  texts.has(scanTextId(b.id)) || b.holdings.some((h) => h.kind === 'ebook' && h.textLayer === 'ocr' && !!h.fileId && texts.has(h.fileId))

/** Sách có khớp bộ lọc dạng sách không. `texts`: mã các tệp đã có chữ từng trang. "Có sách giấy" gồm cả sách giấy có thêm ebook; "Có ebook" tương tự. */
export const matchFormat = (b: Book, k: FormatFilter, texts: ReadonlySet<string>) => {
  if (!k) return true
  if (k === 'scanned') return isDigitized(b, texts)
  const f = formatOf(b)
  if (k === 'hasPrint') return f === 'print' || f === 'both'
  if (k === 'hasEbook') return f === 'ebook' || f === 'both'
  return f === k
}

export const FORMAT_OPTIONS: { key: FormatKey; slug: string; label: string }[] = [
  { key: 'hasPrint', slug: 'co-sach-giay', label: 'Có sách giấy' },
  { key: 'print', slug: 'chi-sach-giay', label: 'Chỉ sách giấy' },
  { key: 'both', slug: 'ca-hai', label: 'Có cả hai' },
  { key: 'ebook', slug: 'ebook-only', label: 'Ebook only' },
  { key: 'hasEbook', slug: 'co-ebook', label: 'Có ebook' },
  { key: 'scanned', slug: 'da-so-hoa', label: 'Đã số hóa' },
]
