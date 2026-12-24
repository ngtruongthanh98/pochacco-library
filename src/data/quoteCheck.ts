// Đối chiếu một trích dẫn với chữ của sách đang có trong kho (bản số hóa sách giấy hoặc chữ bóc từ PDF).
import { gunzipSync, strFromU8 } from 'fflate'
import { hitPage, searchApprox, wordsAt, type TextHit } from '../search/textSearch'
import type { Book, EbookHolding } from '../types/book'
import type { Excerpt } from '../types/excerpt'
import type { StoreConfig } from './githubStore'
import type { BookText } from './pdfText'
import { loadScan, scanTextId } from './scan'
import { bodyText, stripMarks } from './scanNotes'
import { listTexts, loadText, type TextEntry } from './textStore'

export type Located =
  | { state: 'exact'; page: string; pageSource: 'print' | 'ebook'; nth: number }
  | { state: 'near'; page: string; pageSource: 'print' | 'ebook'; nth: number; found: string; diff: Diff[] }
  | { state: 'none' }
/** Chỗ lệch: chữ trong trích dẫn và chữ trong sách (một bên có thể rỗng) */
export type Diff = { mine: string; book: string }

/** So từng chữ của hai đoạn (dãy con chung dài nhất), gom các chữ lệch liền nhau. */
export function diffWords(mine: string[], book: string[]): Diff[] {
  const a = mine.map((w) => w.toLowerCase())
  const b = book.map((w) => w.toLowerCase())
  const t = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1))
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1])
  const out: Diff[] = []
  let i = 0
  let j = 0
  let x: string[] = []
  let y: string[] = []
  const flush = () => {
    if (x.length || y.length) out.push({ mine: x.join(' '), book: y.join(' ') })
    x = []
    y = []
  }
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      flush()
      i++
      j++
    } else if (j >= b.length || (i < a.length && t[i + 1][j] >= t[i][j + 1])) x.push(mine[i++])
    else y.push(book[j++])
  }
  flush()
  return out
}

const WORD = /[\p{L}\p{N}]+/gu
const plainWords = (s: string): string[] => s.normalize('NFC').match(WORD) ?? []
/** "a […] b", "a (...) b": người trích lược bớt ở giữa, mỗi phần phải khớp riêng. */
const parts = (s: string) => s.split(/\s*(?:\[\s*(?:…|\.{3})\s*\]|\(\s*(?:…|\.{3})\s*\)|…|\.{3})\s*/).filter((p) => plainWords(p).length > 0)

const range = (h: Pick<TextHit, 'pdf' | 'printed' | 'pdfEnd' | 'printedEnd' | 'label' | 'labelEnd'>) => ({ page: hitPage(h).page, pageSource: hitPage(h).source, nth: h.pdf })

/** Tìm trích dẫn trong chữ của một cuốn. Khớp là đúng từng chữ, kể cả dấu; không xét dấu câu và chữ hoa. */
export function locateQuote(book: BookText, quote: string): Located {
  const segments = parts(quote)
  if (!segments.length) return { state: 'none' }
  const hits = segments.map((s) => wordsAt(book, plainWords(s)))
  if (hits.every((h) => h)) {
    const first = hits[0]!
    const last = hits.at(-1)!
    return { state: 'exact', ...range(last.pdf >= first.pdf ? { ...first, pdfEnd: last.pdfEnd, printedEnd: last.printedEnd, labelEnd: last.labelEnd } : first) }
  }
  const near = searchApprox(book, quote, 0.4, 1).hits[0]
  if (!near) return { state: 'none' }
  // Đoạn tìm gần đúng có thể thiếu vài chữ ở hai đầu; lấy thêm lân cận rồi bỏ phần thừa ở mép.
  const mine = plainWords(quote)
  const wide = plainWords(near.before.split(/\s+/).slice(-6).join(' ')).concat(plainWords(near.quote), plainWords(near.after.split(/\s+/).slice(0, 6).join(' ')))
  let best = { from: 0, to: wide.length, bad: Infinity }
  for (let from = 0; from <= Math.min(12, wide.length); from++)
    for (let to = wide.length; to > Math.max(from, wide.length - 13); to--) {
      const bad = diffWords(mine, wide.slice(from, to)).reduce((n, d) => n + plainWords(d.mine).length + plainWords(d.book).length, 0)
      if (bad < best.bad) best = { from, to, bad }
    }
  return { state: 'near', ...range(near), found: near.quote, diff: diffWords(mine, wide.slice(best.from, best.to)) }
}

export type CheckResult = Located & { draft?: boolean; where?: 'scan' | 'pdf'; fileId?: string }

const opened = new Map<string, BookText>()
const readText = async (cfg: StoreConfig, e: TextEntry) => {
  let t = opened.get(e.sha)
  if (!t) {
    t = JSON.parse(strFromU8(gunzipSync(new Uint8Array(await loadText(cfg, e))))) as BookText
    if (opened.size > 6) opened.delete(opened.keys().next().value!)
    opened.set(e.sha, t)
  }
  return t
}

let bodies: { id: string; at: number; text: Promise<BookText> } | null = null
/** Lời văn của bản số hóa, đã bỏ chú thích và dấu gọi chú thích; giữ một phút để đối chiếu cả danh sách. */
const readBody = (cfg: StoreConfig, bookId: string) => {
  if (bodies?.id !== bookId || Date.now() - bodies.at > 60_000) {
    const text = loadScan(cfg, bookId).then(bodyText)
    bodies = { id: bookId, at: Date.now(), text }
    text.catch(() => (bodies = null))
  }
  return bodies.text
}

/** Các bản chữ của một cuốn có trong kho: bản số hóa trước, rồi tới PDF. */
export const textsOf = (book: Book, entries: Map<string, TextEntry>) => [
  ...(entries.has(scanTextId(book.id)) ? [{ where: 'scan' as const, entry: entries.get(scanTextId(book.id))!, draft: false }] : []),
  ...book.holdings
    .filter((h): h is EbookHolding => h.kind === 'ebook' && !!h.fileId && entries.has(h.fileId))
    .map((h) => ({ where: 'pdf' as const, entry: entries.get(h.fileId!)!, draft: h.textLayer === 'ocr' })),
]

/** null: cuốn này chưa có chữ trong kho nên không đối chiếu được. */
export async function checkQuote(cfg: StoreConfig, book: Book, ex: Pick<Excerpt, 'text'>, entries: Map<string, TextEntry>): Promise<CheckResult | null> {
  const sources = textsOf(book, entries)
  if (!sources.length) return null
  let best: CheckResult = { state: 'none' }
  for (const s of sources) {
    let r = locateQuote(await readText(cfg, s.entry), ex.text)
    // Số chú thích dính vào chữ, hoặc chú thích cuối trang xen giữa câu, làm câu chép đúng vẫn bị coi là lệch.
    if (s.where === 'scan' && r.state !== 'exact') {
      const clean = await readBody(cfg, book.id).then((t) => locateQuote(t, stripMarks(ex.text)), () => r)
      if (clean.state === 'exact' || (r.state === 'near' && clean.state === 'near' && clean.diff.length < r.diff.length)) r = clean
    }
    const full: CheckResult = { ...r, where: s.where, ...(s.draft ? { draft: true } : {}), ...(s.where === 'pdf' ? { fileId: s.entry.fileId } : {}) }
    if (r.state === 'exact') return full
    if (r.state === 'near' && best.state === 'none') best = full
  }
  return best
}

const pages = (s?: string) => (s ?? '').toLowerCase().replace(/\s*[–-]\s*/g, '-').trim()
/** Số trang ghi trong trích dẫn có trùng nơi tìm thấy không; không so được (khác cách đánh số) thì coi như không lệch. */
export const samePage = (ex: Pick<Excerpt, 'page' | 'pageSource'>, r: { page: string; pageSource: 'print' | 'ebook' }) => {
  if (!r.page || (ex.pageSource ?? 'print') !== r.pageSource) return true
  return pages(ex.page) === pages(r.page)
}

let entriesAt = 0
let entries: Promise<Map<string, TextEntry>> | null = null
/** Danh sách bản chữ trong kho, giữ một phút để đối chiếu nhiều trích dẫn không phải hỏi lại. */
export const textEntries = (cfg: StoreConfig) => {
  if (!entries || Date.now() - entriesAt > 60_000) {
    entriesAt = Date.now()
    entries = listTexts(cfg).then((l) => new Map(l.map((e) => [e.fileId, e])))
    entries.catch(() => (entries = null))
  }
  return entries
}
