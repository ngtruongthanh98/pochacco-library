import { PAGE_BREAK, type BookText } from '../data/pdfText'
import { foldVi } from './normalizeVi'

/** Một chỗ khớp trong sách. `pdf` là trang trong tệp, `printed` là số trang in (0 nếu không rõ). */
export type TextHit = {
  pdf: number
  printed: number
  pdfEnd: number
  printedEnd: number
  before: string
  match: string
  after: string
  /** Chỉ có ở bản số hóa sách giấy: số in trên trang, rỗng nếu trang không in số. */
  label?: string
  labelEnd?: string
  /** Trọn câu chứa chỗ khớp, để chép làm trích dẫn. */
  quote: string
  /** Độ giống (0 tới 1) khi tìm gần đúng. */
  score?: number
}
export type TextResult = { total: number; hits: TextHit[] }

const FOLDS: Record<string, string> = {
  a: 'aàáảãạăằắẳẵặâầấẩẫậ',
  d: 'dđ',
  e: 'eèéẻẽẹêềếểễệ',
  i: 'iìíỉĩị',
  o: 'oòóỏõọôồốổỗộơờớởỡợ',
  u: 'uùúủũụưừứửữự',
  y: 'yỳýỷỹỵ',
}
const esc = (c: string) => c.replace(/[\\^$.*+?()[\]{}|/-]/g, '\\$&')

// Hai cách đặt dấu (hoá, hóa) và hai cách viết i, y cuối (kĩ, kỹ) đều được dùng trong sách.
const TONES = ['', '\u0300', '\u0301', '\u0309', '\u0303', '\u0323']
const PAIRS = new Map<string, string>()
for (const pair of ['oa', 'oe', 'uy'])
  for (const t of TONES.slice(1)) {
    const a = (pair[0] + t + pair[1]).normalize('NFC')
    const b = (pair[0] + pair[1] + t).normalize('NFC')
    PAIRS.set(a, b)
    PAIRS.set(b, a)
  }
const IY = new Map<string, string>()
for (const t of TONES) {
  const i = ('i' + t).normalize('NFC')
  const y = ('y' + t).normalize('NFC')
  IY.set(i, y)
  IY.set(y, i)
}

/** Một chữ: cho phép một khoảng trắng lọt giữa các chữ cái, vì vài trang PDF bị giãn chữ. */
const letters = (w: string, exact: boolean) =>
  [...w].map((c) => (!exact && FOLDS[c] ? `[${FOLDS[c]}]` : esc(c))).join('[ \\n]?')

const wordPattern = (w: string, exact: boolean): string => {
  if (!exact) return letters(w, false).replace(/\[iìíỉĩị\]$|\[yỳýỷỹỵ\]$/, (m) => (/^[^aeou]*[iy]$/.test(w) || /qu[iy]$/.test(w) ? '[iìíỉĩịyỳýỷỹỵ]' : m))
  const forms = new Set([w])
  for (const [a, b] of PAIRS) if (w.endsWith(a)) forms.add(w.slice(0, -a.length) + b)
  const last = w.at(-1)!
  if (IY.has(last) && /(?:^|qu|[bcdđghklmnprstvx])$/.test(w.slice(0, -1)) && w.length > 1) forms.add(w.slice(0, -1) + IY.get(last))
  const all = [...forms].map((f) => letters(f, true))
  return all.length > 1 ? `(?:${all.join('|')})` : all[0]
}

const WORDS = /[\p{L}\p{N}]+/gu
export const queryWords = (q: string) => q.normalize('NFC').replace(/[Ðð]/g, 'đ').toLowerCase().match(WORDS) ?? []

/** Gõ có dấu thì tìm đúng dấu; gõ không dấu thì tìm mọi cách bỏ dấu. Giữa hai chữ chấp nhận dấu câu, xuống dòng, sang trang và số chú thích. */
export function compileQuery(q: string): RegExp | null {
  const words = queryWords(q)
  if (!words.length || words.join('').length < 2) return null
  const exact = words.some((w) => foldVi(w) !== w)
  const gap = '[^\\p{L}\\p{N}]{1,8}?(?:\\d{1,3}[^\\p{L}\\p{N}]{1,4}?)?'
  return new RegExp(`(?<![\\p{L}\\p{N}])${words.map((w) => wordPattern(w, exact)).join(gap)}(?![\\p{L}\\p{N}])`, 'giu')
}

/** Nối các dòng thành câu liền: bỏ xuống dòng, giữ gạch nối của tên phiên âm bị ngắt ("In-ke-rơ-\\nman"). */
export const flow = (s: string) =>
  s
    .replace(/(\p{L})-[\n\f]+(?=\p{L})/gu, '$1-')
    .replace(/[\s\f]+/g, ' ')
    .replace(/ ([,.;:!?])/g, '$1')

const SIDE = 170
const END = /[.!?…]["”»)]*\s+(?=["“«(\-–—]*\s*[\p{Lu}\d])/gu

const sentence = (text: string, from: number, to: number): string => {
  const MAX = 700
  const left = text.slice(Math.max(0, from - MAX), from)
  const right = text.slice(to, to + MAX)
  let start = -1
  for (const m of left.matchAll(END)) start = m.index + m[0].length
  if (start < 0) start = from <= MAX ? 0 : left.search(/\s/) + 1
  END.lastIndex = 0
  const end = END.exec(right)
  END.lastIndex = 0
  const stop = end ? end.index + end[0].trimEnd().length : right.length < MAX ? right.length : right.lastIndexOf(' ')
  return flow(left.slice(start) + text.slice(from, to) + right.slice(0, stop)).trim()
}

/** Vị trí bắt đầu của từng trang trong chuỗi. */
const pageStarts = (text: string) => {
  const out = [0]
  for (let i = text.indexOf(PAGE_BREAK); i >= 0; i = text.indexOf(PAGE_BREAK, i + 1)) out.push(i + 1)
  return out
}
const pageAt = (starts: number[], at: number) => {
  let lo = 0
  let hi = starts.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (starts[mid] <= at) lo = mid
    else hi = mid - 1
  }
  return lo
}

const hitAt = (book: BookText, starts: number[], from: number, to: number, score?: number): TextHit => {
  const { text, pages } = book
  const [pdf, printed] = pages[pageAt(starts, from)] ?? [1, 0]
  const [pdfEnd, printedEnd] = pages[pageAt(starts, to - 1)] ?? [pdf, printed]
  const a = Math.max(0, from - SIDE)
  const before = text.slice(a, from)
  const after = text.slice(to, to + SIDE)
  return {
    pdf,
    printed,
    pdfEnd,
    printedEnd,
    ...(book.labels ? { label: book.labels[pdf - 1] ?? '', labelEnd: book.labels[pdfEnd - 1] ?? '' } : {}),
    before: flow(a > 0 ? before.slice(before.search(/\s/) + 1) : before).trimStart(),
    match: flow(text.slice(from, to)),
    after: flow(to + SIDE < text.length ? after.slice(0, Math.max(0, after.search(/\s\S*$/))) : after).trimEnd(),
    quote: score === undefined ? sentence(text, from, to) : flow(text.slice(from, to)).trim(),
    ...(score === undefined ? {} : { score }),
  }
}

export function searchText(book: BookText, re: RegExp, limit = 200): TextResult {
  const starts = pageStarts(book.text)
  const hits: TextHit[] = []
  let total = 0
  re.lastIndex = 0
  for (let m = re.exec(book.text); m; m = re.exec(book.text)) {
    total++
    if (hits.length < limit) hits.push(hitAt(book, starts, m.index, m.index + m[0].length))
  }
  return { total, hits }
}

export const APPROX_MIN_WORDS = 6

/**
 * Tìm đoạn gần giống: câu trích có thể lệch vài chữ so với bản in. Đếm các cụm ba chữ liền nhau của câu cần tìm
 * trong một cửa sổ chữ cỡ bằng câu đó, lấy những chỗ trùng nhiều nhất.
 */
export function searchApprox(book: BookText, q: string, min = 0.4, limit = 3): TextResult {
  const words = queryWords(q).map(foldVi)
  if (words.length < APPROX_MIN_WORDS) return { total: 0, hits: [] }
  const grams = new Map<string, number>()
  for (let i = 0; i + 2 < words.length; i++) grams.set(`${words[i]} ${words[i + 1]} ${words[i + 2]}`, i)
  const known = new Map<string, string>()
  const wanted = new Set(words)
  const at: { gram: number; word: number; from: number; to: number }[] = []
  let w1 = ''
  let w2 = ''
  let p1 = 0
  let p2 = 0
  let n = 0
  for (const m of book.text.matchAll(WORDS)) {
    let w = known.get(m[0])
    if (w === undefined) {
      w = foldVi(m[0])
      if (!wanted.has(w)) w = ''
      known.set(m[0], w)
    }
    if (w && w1 && w2) {
      const g = grams.get(`${w1} ${w2} ${w}`)
      if (g !== undefined) at.push({ gram: g, word: n, from: p1, to: m.index + m[0].length })
    }
    w1 = w2
    p1 = p2
    w2 = w
    p2 = m.index
    n++
  }
  const span = Math.ceil(words.length * 1.4) + 4
  const found: { from: number; to: number; score: number }[] = []
  for (let i = 0; i < at.length; i++) {
    const seen = new Set<number>()
    let j = i
    for (; j < at.length && at[j].word - at[i].word <= span; j++) seen.add(at[j].gram)
    const score = seen.size / grams.size
    if (score >= min) found.push({ from: at[i].from, to: at[j - 1].to, score })
  }
  found.sort((a, b) => b.score - a.score || a.to - a.from - (b.to - b.from))
  const best: typeof found = []
  for (const f of found) if (!best.some((x) => f.from < x.to && x.from < f.to)) best.push(f)
  const starts = pageStarts(book.text)
  return { total: best.length, hits: best.slice(0, limit).map((f) => hitAt(book, starts, f.from, f.to, f.score)) }
}

/** Chỗ đầu tiên có đúng dãy chữ này, liền nhau, đúng cả dấu (không xét dấu câu, chữ hoa). Cụm quá ngắn thì không tính. */
export function wordsAt(book: BookText, words: string[]): TextHit | null {
  const want = words.map((w) => w.normalize('NFC').toLowerCase())
  if (want.join('').length < 4) return null
  const seen: { w: string; from: number; to: number }[] = []
  for (const m of book.text.matchAll(WORDS)) {
    seen.push({ w: m[0].normalize('NFC').toLowerCase(), from: m.index, to: m.index + m[0].length })
    if (seen.length > want.length) seen.shift()
    if (seen.length === want.length && seen[want.length - 1].w === want[want.length - 1] && seen.every((x, i) => x.w === want[i])) return hitAt(book, pageStarts(book.text), seen[0].from, seen[want.length - 1].to)
  }
  return null
}

/** "tr. 45", "tr. 45–46", hoặc theo trang PDF khi không đọc được số trang in. */
export const hitPage = (h: Pick<TextHit, 'pdf' | 'printed' | 'pdfEnd' | 'printedEnd' | 'label' | 'labelEnd'>): { page: string; source: 'print' | 'ebook' } => {
  if (h.label !== undefined) return { page: h.label && h.labelEnd && h.labelEnd !== h.label ? `${h.label}-${h.labelEnd}` : h.label, source: 'print' }
  const print = h.printed > 0
  const a = print ? h.printed : h.pdf
  const b = print ? h.printedEnd : h.pdfEnd
  return { page: b > a ? `${a}-${b}` : String(a), source: print ? 'print' : 'ebook' }
}
