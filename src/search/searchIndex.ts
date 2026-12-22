import MiniSearch from 'minisearch'
import { printCopyIds } from '../data/printCopies'
import { categoryLabel } from '../data/categories'
import { nameToString, type Book } from '../types/book'
import { isbn13Of } from './isbn'
import { aliasesIn } from './nameAliases'
import { foldVi, normalizeIsbn } from './normalizeVi'

type Doc = {
  id: string
  title: string
  people: string
  publisher: string
  subjects: string
  aliases: string
  isbn: string
  copyCodes: string
  description: string
}

const peopleOf = (b: Book) => [...(b.authors ?? []), ...(b.translators ?? []), ...(b.editors ?? [])].map(nameToString)

const toDoc = (b: Book): Doc => {
  const title = [b.title, b.subtitle, b.originalTitle].filter(Boolean).join(' ')
  const people = peopleOf(b).join(' ; ')
  const subjects = [...b.holdings.map((h) => (h.kind === 'print' ? (h.location ?? '') : '')), ...(b.categories ?? []).map(categoryLabel), ...(b.subjects ?? []), ...(b.tags ?? []), b.series ?? ''].join(' ; ')
  return {
    id: b.id,
    title,
    people,
    publisher: [b.publisher, b.partner].filter(Boolean).join(' '),
    subjects,
    aliases: aliasesIn(`${title} ; ${people} ; ${(b.subjects ?? []).join(' ; ')} ; ${b.series ?? ''}`).join(' '),
    isbn: [b.isbn13, b.isbn10].filter(Boolean).map((x) => normalizeIsbn(x!)).join(' '),
    copyCodes: b.holdings.filter((h) => h.kind === 'print').flatMap((h, i) => printCopyIds(b.id, h, i)).join(' '),
    description: b.description ?? '',
  }
}

/** Chuỗi để so cụm từ: chỉ còn chữ và số, cách nhau một dấu cách, có cách ở hai đầu. */
const words = (s: string) => ` ${s.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `
const folded = (s: string) => foldVi(words(s))

type Text = { title: string; full: string; people: string; subjects: string }
const textOf = (b: Book, norm: (s: string) => string): Text => ({
  title: norm(b.title),
  full: norm([b.title, b.subtitle, b.originalTitle].filter(Boolean).join(' ; ')),
  people: norm(peopleOf(b).join(' ; ')),
  subjects: norm([...(b.subjects ?? []), b.series ?? ''].join(' ; ')),
})

/** Cụm từ gõ vào xuất hiện nguyên vẹn ở đâu: đúng nhan đề > đầu nhan đề > tên người > trong nhan đề > chủ đề. */
const phraseTier = (t: Text, phrase: string) => {
  if (t.title === phrase) return 6
  if (t.title.startsWith(phrase)) return 4
  if (t.people.includes(phrase)) return 3.6
  if (t.full.includes(phrase)) return 3
  if (t.subjects.includes(phrase)) return 1.5
  return 0
}

export type Hit = { id: string; score: number }
export type LibraryIndex = { search: (query: string) => Hit[] }

const MAIN = ['title', 'people', 'publisher', 'subjects', 'aliases', 'isbn', 'copyCodes', 'description'] as const

export const buildIndex = (books: Book[]): LibraryIndex => {
  const index = new MiniSearch<Doc>({
    fields: [...MAIN],
    storeFields: [],
    processTerm: (term) => foldVi(term),
  })
  index.addAll(books.map(toDoc))
  const byId = new Map(books.map((b) => [b.id, b]))
  // Tính một lần cho mỗi cuốn, chỉ khi cuốn đó lọt vào kết quả.
  const cache = new Map<string, { plain: Text; marked: Text }>()
  const texts = (id: string) => {
    let t = cache.get(id)
    if (!t) {
      const b = byId.get(id)!
      t = { plain: textOf(b, folded), marked: textOf(b, words) }
      cache.set(id, t)
    }
    return t
  }

  const byIsbn = (digits: string): Hit[] =>
    books
      .filter((b) => [b.isbn13, b.isbn10, isbn13Of(b)].some((x) => !!x && normalizeIsbn(x).includes(digits)))
      .map((b) => ({ id: b.id, score: 1 }))

  const search = (query: string): Hit[] => {
    const q = query.trim()
    if (!q) return []
    // ISBN gõ có gạch, có cách, hoặc mới gõ một phần: so trên dãy chữ số.
    if (/^[\d\s-]*[\dXx]$/.test(q)) {
      const digits = normalizeIsbn(q)
      if (digits.length >= 6) {
        const hits = byIsbn(digits)
        if (hits.length) return hits
      }
    }
    const base = {
      fields: [...MAIN] as string[],
      boost: { title: 3, people: 2, isbn: 5, copyCodes: 5, aliases: 1.5, description: 0.3 },
      combineWith: 'AND' as const,
    }
    // Từ cuối có thể đang gõ dở nên cho khớp phần đầu; từ hai chữ cái ("du", "tư") thường đã đủ, chỉ nới khi không có kết quả.
    const strict = index.search(q, { ...base, prefix: (term, i, terms) => i === terms.length - 1 && term.length !== 2 })
    let found: { id: string; score: number }[] = strict
    // Ít kết quả quá thì nối thêm các cuốn gần giống (gõ dở, gõ sai một chữ cái), luôn đứng sau kết quả đúng.
    const near = new Set<string>()
    if (strict.length < 5) {
      const have = new Set(strict.map((r) => r.id as string))
      const loose = index.search(q, { ...base, prefix: true, fuzzy: (term) => (term.length > 4 ? 0.2 : false) })
      const extra = strict.length ? loose.filter((r) => !have.has(r.id)).slice(0, 15) : loose
      for (const r of extra) near.add(r.id)
      found = [...strict, ...extra]
    }
    if (!found.length) {
      // Cuối cùng mới tìm trong ghi chú (chữ viết tay, số đăng ký xuất bản...).
      const terms = folded(q).trim().split(' ')
      return books
        .filter((b) => {
          const note = b.notes ? folded(b.notes) : ''
          return !!note && terms.every((t) => note.includes(t))
        })
        .map((b) => ({ id: b.id, score: 1 }))
    }
    const plain = folded(q)
    const marked = words(q)
    const hasMarks = marked !== plain
    const top = found[0].score || 1
    return found
      .map((r) => {
        const t = texts(r.id)
        const tier = phraseTier(t.plain, plain)
        // Gõ có dấu thì cuốn đúng dấu đứng trước ("Nguyễn Dữ" khác "Nguyễn Du").
        const exact = hasMarks ? phraseTier(t.marked, marked) : 0
        return { id: r.id, score: tier + exact * 2 + r.score / top - (near.has(r.id) ? 100 : 0) }
      })
      .sort((a, b) => b.score - a.score)
  }
  return { search }
}
