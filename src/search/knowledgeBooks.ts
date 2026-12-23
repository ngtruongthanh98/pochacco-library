// Nối một mục của chuyên trang với sách trong thư viện: sách của chính người đó, và sách bàn về người hoặc sự kiện đó.
import { CATEGORY_GROUPS } from '../data/categories'
import type { KnowledgeItem } from '../knowledge/types'
import { nameToString, type Book } from '../types/book'
import { aliasesIn } from './nameAliases'
import { buildTopicIndex, viKey, type TopicIndex } from './topicFinder'

/** Nhóm sách có thể bàn về triết học, lịch sử. Cụm từ như "đổi mới" ở sách ngoại ngữ hay kỹ thuật thì bỏ qua. */
const GROUPS = new Set(['triet-hoc', 'kinh-dien-mac-lenin', 'ton-giao', 'lich-su', 'dia-ly', 'chinh-tri-xa-hoi', 'van-hoa-xa-hoi-giao-duc', 'kinh-te', 'van-hoc-ngon-ngu', 'nghe-thuat-nhom'])

export type Hit = { book: Book; own: boolean; where: 'tác giả' | 'nhan đề' | 'chủ đề'; score: number; /** Các tập, các bản in khác của cùng cuốn */ more: Book[] }

// Chỉ mở rộng khi cả cụm là một tên ("Mác" thêm "Marx"). "lịch sử chủ nghĩa Mác" hay "truyện cổ" thì giữ nguyên.
const wholeName = (f: string) => {
  const all = aliasesIn(f)
  return all.some((x) => viKey(x) === viKey(f)) ? all : []
}
const keys = (forms: string[]) => [...new Set(forms.flatMap((f) => [f, ...wholeName(f)]).map((f) => viKey(f).trim()).filter(Boolean))]
const pattern = (forms: string[]) => {
  const ks = keys(forms)
  // Dùng nhìn trước, nhìn sau cho dấu cách để hai cụm liền nhau vẫn bắt được.
  return ks.length ? new RegExp(`(?<= )(?<!(?:^| )${viKey('hàn').trim()} )(?:${ks.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?= )`, 'u') : null
}

const ORG = new RegExp(`(?<= )(?:${['khoa', 'viện', 'trường', 'đảng', 'ban', 'bộ', 'hội', 'nhà xuất bản', 'nhiều'].map((w) => viKey(w).trim()).join('|')})(?= )`, 'u')
/** Tác giả đúng là người này: "I. Kant", "Kant", "C. Mác"; không phải "Hàn Mặc Tử" hay "Học viện … Hồ Chí Minh". */
const isAuthor = (author: string, forms: string[]) => {
  if (ORG.test(author)) return false
  const a = author.trim()
  return forms.some((f) => {
    if (a === f) return true
    if (!a.endsWith(` ${f}`)) return false
    const rest = a.slice(0, -f.length - 1).split(' ')
    return f.includes(' ') ? rest.every((w) => w.length <= 2) : rest.length <= 4
  })
}

type Prepared = { row: TopicIndex['rows'][number]; authors: string[]; groups: Set<string> }
const prepared = new WeakMap<Book[], Prepared[]>()
const prepare = (books: Book[]) => {
  let p = prepared.get(books)
  if (!p) {
    p = buildTopicIndex(books).rows.map((row) => ({
      row,
      authors: [...(row.book.authors ?? []), ...(row.book.editors ?? [])].map((n) => viKey(nameToString(n))),
      groups: new Set((row.book.categories ?? []).flatMap((c) => CATEGORY_GROUPS.filter((g) => g.items.some((i) => i.id === c)).map((g) => g.id))),
    }))
    prepared.set(books, p)
  }
  return p
}

/** Cùng tủ sách mà khác nhan đề (Tăng Chi Bộ, Tương Ưng Bộ) là hai cuốn; chỉ gộp các tập của một nhan đề. */
const groupKey = (row: Prepared['row']) => (row.group.startsWith('bo:') ? `${row.group}|${viKey(row.book.title.split(/[\s,–-]+(?:Tập|Quyển|Phần)\s/iu)[0])}` : row.group)

/** `main` là nhóm chính của chuyên trang: sách thuộc nhóm này được xếp trước. */
export function booksFor(item: KnowledgeItem, books: Book[], main: string, also: string[] = []): Hit[] {
  const who = keys(item.people ?? [])
  const what = pattern([...(item.people ?? []), ...(item.words ?? [])])
  const found: { h: Hit; group: string; order: number }[] = []
  for (const { row, authors, groups } of prepare(books)) {
    const own = who.length > 0 && authors.some((a) => isAuthor(a, who))
    const field = own ? 'tác giả' : what && [...groups].some((g) => g === main || GROUPS.has(g) || also.includes(g)) ? (what.test(row.key.title) ? 'nhan đề' : what.test(row.key.subjects) ? 'chủ đề' : null) : null
    if (!field) continue
    const score = (field === 'tác giả' ? 6 : field === 'nhan đề' ? 5 : 2) + (groups.has(main) ? 2 : 0) + (row.book.holdings.length ? 0.5 : 0)
    found.push({ h: { book: row.book, own, where: field, score, more: [] }, group: groupKey(row), order: row.order })
  }
  found.sort((a, b) => b.h.score - a.h.score || a.h.book.title.localeCompare(b.h.book.title, 'vi', { numeric: true }) || a.order - b.order)
  const lead = new Map<string, Hit>()
  for (const { h, group } of found) {
    const first = lead.get(group)
    if (first) first.more.push(h.book)
    else lead.set(group, h)
  }
  return [...lead.values()]
}

/** Cuốn trong thư viện có nhan đề này (bỏ khác biệt viết hoa, dấu câu, vị trí dấu). */
export function findWork(title: string, books: Book[], hits: Hit[]): Book | undefined {
  const k = viKey(title)
  const starts = (b: Book) => viKey(b.title).startsWith(k)
  return hits.flatMap((h) => (h.own ? [h.book, ...h.more] : [])).find(starts) ?? hits.map((h) => h.book).find(starts) ?? (k.trim().split(' ').length < 4 ? undefined : books.find((b) => b.status !== 'wishlist' && viKey(b.title) === k))
}

/** Sách nền của cả dòng, dùng khi mục có ít sách riêng. */
export const backgroundBooks = (words: string[], books: Book[], main: string, skip: Hit[], also: string[] = []): Hit[] => {
  const seen = new Set(skip.flatMap((h) => [h.book.id, ...h.more.map((b) => b.id)]))
  return booksFor({ id: '', name: '', lane: '', from: 0, line: '', wiki: '', words }, books, main, also).filter((h) => !seen.has(h.book.id)).slice(0, 8)
}
