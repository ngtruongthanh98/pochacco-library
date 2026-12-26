import type { Book } from '../types/book'
import type { Excerpt } from '../types/excerpt'
import type { RefList } from '../data/refLists'
import { categoryLabel } from '../data/categories'
import { foldVi } from './normalizeVi'
import { scanTextId } from '../data/textId'
import { researchState } from './researchStats'

export type ResearchTopic = { id: string; name: string; terms: string[] }
export const THESIS_TOPICS: ResearchTopic[] = [
  { id: 'ai', name: 'Triết học AI & công nghệ', terms: ['trí tuệ nhân tạo', 'artificial intelligence', 'philosophy of technology', 'triết học công nghệ', 'machine learning', 'học máy', 'algorithmic', 'automation', 'tự động hóa'] },
  { id: 'subject', name: 'Chủ thể tính, ý thức & năng lực hành động', terms: ['chủ thể tính', 'subjectivity', 'subjecthood', 'ý thức', 'consciousness', 'agency', 'human agency', 'chủ thể hành động', 'triết học tâm trí', 'philosophy of mind'] },
  { id: 'labour', name: 'Lao động, tha hóa & kinh tế chính trị', terms: ['lao động', 'tha hóa', 'alienation', 'labor', 'labour', 'political economy', 'kinh tế chính trị', 'giá trị thặng dư', 'surplus value', 'tư bản', 'capitalism', 'chủ nghĩa tư bản'] },
  { id: 'ethics', name: 'Đạo đức AI & trách nhiệm', terms: ['đạo đức', 'ethics', 'responsibility', 'trách nhiệm', 'bất hại', 'non-harming', 'non-harm', 'ai ethics', 'algorithmic fairness', 'justice', 'công bằng'] },
  { id: 'methods', name: 'Phương pháp nghiên cứu & nhận thức luận', terms: ['phương pháp nghiên cứu', 'research methodology', 'research methods', 'nhận thức luận', 'epistemology', 'logic học', 'philosophy of science', 'triết học khoa học'] },
  { id: 'buddhist', name: 'Triết học Phật giáo & Theravāda', terms: ['Phật giáo', 'Buddhism', 'Buddhist', 'Theravāda', 'Theravada', 'Abhidhamma', 'Vi diệu pháp', 'cetanā', 'ahiṃsā'] },
]

const phrase = (s: string) => ' ' + foldVi(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim() + ' '
const hasTerm = (fields: string[], terms: string[]) => fields.some((f) => terms.some((t) => t.trim() && f.includes(t)))
const metadata = (b: Book) => [b.title, b.subtitle, b.originalTitle, ...(b.categories ?? []).map(categoryLabel), ...(b.subjects ?? []), ...(b.tags ?? []), b.series].filter((s): s is string => !!s).map(phrase)
export const textIdsFor = (b: Book) => [scanTextId(b.id), ...b.holdings.flatMap((h) => h.kind === 'ebook' && h.fileId ? [h.fileId] : [])]

export function researchOverview(books: Book[], excerpts: Excerpt[], texts: ReadonlySet<string>, lists: RefList[], topics: ResearchTopic[]) {
  const owned = books.filter((b) => b.status !== 'wishlist')
  const byId = new Map(owned.map((b) => [b.id, b]))
  const saved = [...new Map(excerpts.filter((e) => byId.has(e.bookId) && e.text.trim()).map((e) => [e.id, e])).values()]
  const byBook = new Map<string, Excerpt[]>()
  for (const e of saved) {
    const rows = byBook.get(e.bookId) ?? []
    rows.push(e)
    byBook.set(e.bookId, rows)
  }
  const indexed = new Set(owned.filter((b) => researchState(b, texts) === 'indexed').map((b) => b.id))
  const readable = new Set(owned.filter((b) => researchState(b, texts) === 'readable').map((b) => b.id))
  const checked = saved.filter((e) => !!e.check)
  const citedBooks = owned.filter((b) => byBook.has(b.id)).sort((a, b) => byBook.get(b.id)!.length - byBook.get(a.id)!.length || a.title.localeCompare(b.title, 'vi'))
  const build = (id: string, name: string, rows: Book[], relevant: Excerpt[], terms?: string[]) => ({
    id, name, books: rows, count: rows.length, indexed: rows.filter((b) => indexed.has(b.id)).length,
    ready: rows.filter((b) => indexed.has(b.id) || readable.has(b.id)).length,
    quoted: rows.filter((b) => byBook.has(b.id)).length, quotes: relevant.length,
    checked: relevant.filter((e) => !!e.check).length, terms,
  })
  const papers = lists.map((l) => {
    const relevant = saved.filter((e) => e.papers?.includes(l.id))
    const ids = new Set([...l.books, ...relevant.map((e) => e.bookId)])
    return build(l.id, l.name, owned.filter((b) => ids.has(b.id)), relevant)
  })
  const fields = new Map(owned.map((b) => [b.id, metadata(b)]))
  const suggested = topics.map((t) => {
    const terms = [...new Set(t.terms.map(phrase).filter((s) => s.trim()))]
    const relevant = saved.filter((e) => hasTerm((e.topics ?? []).map(phrase), terms))
    const ids = new Set(relevant.map((e) => e.bookId))
    return build(t.id, t.name, owned.filter((b) => ids.has(b.id) || hasTerm(fields.get(b.id) ?? [], terms)), relevant, t.terms)
  })
  return { total: owned.length, saved, byBook, indexed, readable, checked, citedBooks, papers, suggested,
    withPage: saved.filter((e) => e.page?.trim()).length,
    assigned: saved.filter((e) => e.papers?.some((id) => lists.some((l) => l.id === id))).length }
}

export type TextSnapshot = { month: string; ids: ReadonlySet<string> }
/** Chỉ đếm biểu ghi hiện có trong phạm vi chọn; một sách có nhiều tệp chỉ tính một lần. */
export function monthlyResearch(books: Book[], snapshots: TextSnapshot[]) {
  const owned = books.filter((b) => b.status !== 'wishlist').map((b) => ({ id: b.id, files: textIdsFor(b) }))
  const applicable = new Set(owned.flatMap((b) => b.files))
  const seen = new Set<string>()
  const seenBooks = new Set<string>()
  return snapshots.map(({month, ids}, i) => {
    const files = [...ids].filter((id) => applicable.has(id))
    const present = owned.filter((b) => b.files.some((id) => ids.has(id)))
    const newFiles = files.filter((id) => !seen.has(id))
    const newBooks = present.filter((b) => !seenBooks.has(b.id))
    files.forEach((id) => seen.add(id))
    present.forEach((b) => seenBooks.add(b.id))
    return { month, files: newFiles.length, books: newBooks.length, total: present.length, baseline: i === 0 }
  }).slice(1)
}

/** Mười hai tháng gồm tháng hiện tại, với một mốc nền tháng trước; múi giờ Việt Nam. */
export function monthBoundaries(now = new Date()) {
  const vn = new Date(now.getTime() + 7 * 3600000)
  const year = vn.getUTCFullYear(), month = vn.getUTCMonth()
  return Array.from({ length: 13 }, (_, i) => {
    const d = new Date(Date.UTC(year, month - 12 + i, 1))
    const key = d.toISOString().slice(0, 7)
    const until = i === 12 ? now.toISOString() : new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) - 7 * 3600000 - 1).toISOString()
    return { month: key, until }
  })
}
