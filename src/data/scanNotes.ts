// Tách nội dung chính và chú thích cuối trang của một trang số hóa, và đọc các dấu gọi chú thích (¹⁾, ¹*, ¹⁷⁷).
import { scanText, type ScanPage } from './scan'

const DIGITS = '⁰¹²³⁴⁵⁶⁷⁸⁹'
const LETTERS: Record<string, string> = { ᵃ: 'a', ᵇ: 'b', ᶜ: 'c', ᵈ: 'd', ᵉ: 'e' }
/** Dấu gọi chú thích viết trên dòng. "m²", "km³" là đơn vị đo nên không tính. */
const MARK = /(?<!(?<!\p{L})[ckdm]?m)[⁰¹²³⁴⁵⁶⁷⁸⁹]+[ᵃᵇᶜᵈᵉ]?[*⁾]?/gu
export const plainMark = (m: string) => [...m].map((c) => (DIGITS.includes(c) ? String(DIGITS.indexOf(c)) : c === '⁾' ? ')' : (LETTERS[c] ?? c))).join('')

/** Bỏ dấu gọi chú thích, để đoạn chép ra hay lưu trích dẫn chỉ còn lời văn. */
export const stripMarks = (s: string) => s.replace(new RegExp(`[^\\S\\n]?(?:${MARK.source})`, 'gu'), '')

export type Piece = { text: string; mark?: string }
/** Cắt một đoạn thành chữ thường và các dấu gọi chú thích. */
export function pieces(s: string): Piece[] {
  const out: Piece[] = []
  let from = 0
  for (const m of s.matchAll(MARK)) {
    if (m.index > from) out.push({ text: s.slice(from, m.index) })
    out.push({ text: m[0], mark: plainMark(m[0]) })
    from = m.index + m[0].length
  }
  if (from < s.length) out.push({ text: s.slice(from) })
  return out
}

/** "193) …", "77b) …", "1* …" ở đầu đoạn: số của chú thích. */
export const noteKey = (para: string): string | null => {
  const m = /^(\d+[a-eđ]?\)|\d+\*)(?=\s*\S)/.exec(para)
  return m ? m[1] : null
}
const startsLow = (s: string) => {
  const c = /\p{L}/u.exec(s.slice(0, 3))?.[0]
  return !!c && c !== c.toUpperCase()
}

/** Chú thích luôn nằm cuối trang, nên chỉ cần tìm đoạn đầu tiên thuộc phần chú thích. */
export function splitNotes(page: Pick<ScanPage, 'text' | 'note' | 'notesFrom'>): { body: string[]; notes: string[] } {
  const paras = (page.text ?? '').split(/\n{2,}/).filter((p) => p.trim())
  if (page.notesFrom !== undefined) return { body: paras.slice(0, page.notesFrom), notes: paras.slice(page.notesFrom) }
  const marks = new Set([...(page.text ?? '').matchAll(MARK)].map((m) => plainMark(m[0])))
  let at = paras.findIndex((p, i) => {
    const k = noteKey(p)
    // Đánh số ngay trong bài ("1) Hai cực…") không có dấu gọi, và sau đó còn lời văn.
    return !!k && i > 0 && (marks.has(k) || paras.slice(i).every((x) => noteKey(x)))
  })
  if (at < 0) at = paras.length
  // Phần tiếp của chú thích trang trước không có số ở đầu; người chép đã ghi điều đó trong ghi chú của trang.
  if (/(?:đoạn|phần) tiếp của/.test(page.note ?? '')) {
    const cont = paras.findIndex((p, i) => i > 0 && i < at && startsLow(p))
    if (cont > 0) at = cont
  }
  return { body: paras.slice(0, at), notes: paras.slice(at) }
}

/** Chỉ lời văn chính, không dấu gọi và không chú thích: câu vắt qua hai trang nhờ vậy vẫn liền. */
export const bodyText = (pages: ScanPage[]) => scanText(pages.map((p) => (p.text ? { ...p, text: stripMarks(splitNotes(p).body.join('\n\n')) } : p)))
