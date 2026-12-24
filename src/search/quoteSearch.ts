import { foldVi } from './normalizeVi'

const WORD = /[\p{L}\p{N}]+/gu
/** Bỏ dấu từng ký tự một, để vị trí trong chuỗi bỏ dấu vẫn đúng với chuỗi gốc. */
const foldSame = (s: string) => [...s].map((c) => { const f = foldVi(c); return f.length === c.length ? f : c }).join('')

export type QuoteQuery = { phrase: RegExp; words: string[] } | null
/** Cụm từ cần tìm, không xét dấu và dấu câu. */
export const quoteQuery = (q: string): QuoteQuery => {
  const words = foldSame(q.normalize('NFC')).match(WORD) ?? []
  // Chữ cuối có thể đang gõ dở nên cho khớp phần đầu.
  return words.length ? { phrase: new RegExp(`(?<![\\p{L}\\p{N}])${words.join('[^\\p{L}\\p{N}]+')}`, 'gu'), words } : null
}
export const hasPhrase = (s: string, q: NonNullable<QuoteQuery>) => foldSame(s.normalize('NFC')).search(q.phrase) >= 0
export const hasWords = (s: string, q: NonNullable<QuoteQuery>) => {
  const have = new Set(foldSame(s.normalize('NFC')).match(WORD) ?? [])
  return q.words.every((w) => have.has(w))
}
/** Cắt đoạn thành phần thường và phần cần tô: tô cụm từ, không có cụm thì tô từng chữ. */
export function markQuote(s: string, q: QuoteQuery): { text: string; hit: boolean }[] {
  const text = s.normalize('NFC')
  if (!q) return [{ text, hit: false }]
  const flat = foldSame(text)
  const spans: [number, number][] = [...flat.matchAll(q.phrase)].map((m) => [m.index, m.index + m[0].length])
  if (!spans.length && q.words.length > 1) for (const m of flat.matchAll(WORD)) if (q.words.includes(m[0])) spans.push([m.index, m.index + m[0].length])
  const out: { text: string; hit: boolean }[] = []
  let at = 0
  for (const [a, b] of spans) {
    if (a > at) out.push({ text: text.slice(at, a), hit: false })
    out.push({ text: text.slice(a, b), hit: true })
    at = b
  }
  if (at < text.length) out.push({ text: text.slice(at), hit: false })
  return out
}
