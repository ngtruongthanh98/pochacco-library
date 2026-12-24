// Xuất trích dẫn ra Word hoặc chữ thường: dẫn nguồn trong bài theo kiểu đã chọn, kèm danh mục tài liệu tham khảo.
import type { Book } from '../types/book'
import { roleLabel, type Excerpt } from '../types/excerpt'
import { pageLabel } from './cite'
import { buildReferences, checkBook, inText, STYLES, type StyleId } from './references'

/** Dẫn trong bài có số trang: (Mác, 1995, tr. 45); APA (Marx, 1995, p. 45); Chicago (Marx 1995, 45); MLA (Marx 45). */
export function inTextPage(book: Book, style: StyleId, ex: Pick<Excerpt, 'page' | 'pageSource'>, num?: number): string {
  const p = ex.page?.trim().replace(/\s*-\s*/g, '–')
  const pdf = ex.pageSource === 'ebook'
  if (num !== undefined) return p ? `[${num}, ${pageLabel(p)}${pdf ? ' của tệp PDF' : ''}]` : `[${num}]`
  const base = inText(book, style)
  if (!p) return base
  const many = /[–,]/.test(p)
  const where =
    style === 'vn' ? `, ${pageLabel(p)}${pdf ? ' của tệp PDF' : ''}` : `${style === 'mla' ? ' ' : ', '}${style === 'chicago' || style === 'mla' ? '' : many ? 'pp. ' : 'p. '}${p}${pdf ? ' of the PDF' : ''}`
  return base.replace(/\)$/, `${where})`)
}

const STYLE_KEY = 'pochacco-library:cite-style'
/** Kiểu dẫn nguồn đã chọn ở mục Trích dẫn, dùng cho mọi nút chép trong app. */
export const savedStyle = (): StyleId => {
  try {
    const v = localStorage.getItem(STYLE_KEY) as StyleId | null
    if (v && v !== 'bibtex' && STYLES.some((s) => s.id === v)) return v
  } catch {
    /* bộ nhớ trình duyệt bị chặn */
  }
  return 'vn'
}
export const keepStyle = (v: StyleId) => {
  try {
    localStorage.setItem(STYLE_KEY, v)
  } catch {
    /* chỉ giữ trong phiên này */
  }
}
/** Nguyên văn trong ngoặc kép kèm dẫn nguồn theo kiểu đã chọn. */
export const quoteLine = (book: Book | undefined, ex: Pick<Excerpt, 'text' | 'page' | 'pageSource'>, style: StyleId = savedStyle()) =>
  `“${ex.text.trim()}” ${book ? inTextPage(book, style, ex) : pageLabel(ex.page) && `(${pageLabel(ex.page)})`}`.trim()
/** Dòng tài liệu tham khảo của một cuốn theo kiểu đã chọn. */
export const refLine = (book: Book, style: StyleId = savedStyle()) => buildReferences([book], style)[0]?.text ?? ''

export type Problem = { key: 'page' | 'pdf' | 'check' | 'book'; label: string; ids: string[] }
/** Những chỗ cần xử lý trước khi đưa vào bài. */
export function quoteProblems(list: Excerpt[], books: Map<string, Book>, style: StyleId = 'vn'): Problem[] {
  const pick = (f: (e: Excerpt) => boolean) => list.filter(f).map((e) => e.id)
  const lacking = (e: Excerpt) => {
    const b = books.get(e.bookId)
    return !b || checkBook(b, style).some((i) => i.level === 'error')
  }
  return (
    [
      { key: 'page', label: 'chưa có số trang', ids: pick((e) => !e.page?.trim()) },
      { key: 'pdf', label: 'ghi số trang của tệp PDF, chưa phải số trang in', ids: pick((e) => !!e.page?.trim() && e.pageSource === 'ebook') },
      { key: 'check', label: 'chưa đối chiếu với sách', ids: pick((e) => !e.check) },
      { key: 'book', label: 'từ sách còn thiếu thông tin để dẫn nguồn', ids: pick(lacking) },
    ] as Problem[]
  ).filter((p) => p.ids.length)
}

export type QuoteGroup = { title: string; list: Excerpt[] }
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

export function exportQuotes(title: string, groups: QuoteGroup[], books: Map<string, Book>, opt: { style: StyleId; numbered?: boolean; listBooks?: string[] }): { text: string; html: string } {
  const style = opt.style === 'bibtex' ? 'vn' : opt.style
  const ids = new Set([...(opt.listBooks ?? []), ...groups.flatMap((g) => g.list.map((e) => e.bookId))])
  const refs = buildReferences([...ids].map((id) => books.get(id)).filter((b): b is Book => !!b), style)
  const useNum = !!opt.numbered && style === 'vn'
  const num = new Map(refs.map((r, i) => [r.book.id, i + 1]))
  const text = [title, '']
  let html = `<h2>${esc(title)}</h2>`
  for (const g of groups) {
    text.push(g.title, '')
    html += `<h3>${esc(g.title)}</h3>`
    for (const e of g.list) {
      const b = books.get(e.bookId)
      const cite = b ? inTextPage(b, style, e, useNum ? num.get(b.id) : undefined) : '(sách đã bị xóa)'
      const [open, close] = ['“', '”']
      const extra = [e.role && roleLabel(e.role), !e.check && 'chưa đối chiếu với sách'].filter(Boolean).join('; ')
      text.push(`${open}${e.text.trim()}${close} ${cite}${extra ? `\n  [${extra}]` : ''}${e.note ? `\n  Ghi chú: ${e.note}` : ''}`, '')
      const ps = e.text.trim().split(/\n\s*\n/).map((p) => esc(p).replace(/\n/g, '<br>'))
      html += ps.map((p, i) => `<p style="margin:0 0 4pt 0.4in">${i === 0 ? open : ''}${p}${i === ps.length - 1 ? `${close} ${esc(cite)}` : ''}</p>`).join('')
      if (extra) html += `<p style="margin:0 0 4pt 0.4in;color:#777;font-size:11pt">${esc(extra)}</p>`
      if (e.note) html += `<p style="margin:0 0 4pt 0.4in;font-size:11pt"><i>Ghi chú: ${esc(e.note)}</i></p>`
      html += '<p style="margin:0">&nbsp;</p>'
    }
  }
  const head = style === 'vn' ? 'Tài liệu tham khảo' : 'References'
  text.push(head, ...refs.map((r, i) => (useNum ? `[${i + 1}] ` : '') + r.text))
  html += `<h3>${head}</h3>` + refs.map((r, i) => `<p style="margin:0 0 6pt 0;${useNum ? '' : 'padding-left:0.5in;text-indent:-0.5in;'}">${useNum ? `[${i + 1}] ` : ''}${r.html}</p>`).join('')
  return { text: text.join('\n'), html }
}

export const wordFile = (title: string, html: string) =>
  `<html><head><meta charset="utf-8"><title>${esc(title)}</title></head><body style="font-family:'Times New Roman';font-size:13pt">${html}</body></html>`
