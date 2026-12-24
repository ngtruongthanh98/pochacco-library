// Tìm mối liên hệ giữa các trích dẫn: chủ đề theo sách, chủ đề đi cùng nhau, đoạn gần ý ở hai cuốn khác nhau.
// Mọi thứ đếm trực tiếp từ trích dẫn đã lưu, không suy diễn.
import { normTopic, sameTopic, topicCounts } from '../data/cite'
import type { Excerpt, ExcerptRole } from '../types/excerpt'
import { queryWords } from './textSearch'
import { THEMES } from './themes'

const key = (t: string) => normTopic(t).toLocaleLowerCase('vi')

export type Matrix = { topics: string[]; books: string[]; count: (topic: string, book: string) => number }
export function topicMatrix(all: Excerpt[], maxTopics = 15, maxBooks = 10): Matrix {
  const cells = new Map<string, number>()
  const perBook = new Map<string, number>()
  for (const e of all)
    for (const t of e.topics ?? []) {
      cells.set(`${key(t)}|${e.bookId}`, (cells.get(`${key(t)}|${e.bookId}`) ?? 0) + 1)
      perBook.set(e.bookId, (perBook.get(e.bookId) ?? 0) + 1)
    }
  return {
    topics: topicCounts(all).slice(0, maxTopics).map((t) => t.topic),
    books: [...perBook].sort((a, b) => b[1] - a[1]).slice(0, maxBooks).map(([id]) => id),
    count: (t, b) => cells.get(`${key(t)}|${b}`) ?? 0,
  }
}

/** Chủ đề theo vai trò của trích dẫn: đã có định nghĩa, luận điểm, số liệu… chưa. */
export function roleMatrix(all: Excerpt[], maxTopics = 15): { topics: string[]; count: (topic: string, role: ExcerptRole) => number } {
  const cells = new Map<string, number>()
  for (const e of all) if (e.role) for (const t of new Set((e.topics ?? []).map(key))) cells.set(`${t}|${e.role}`, (cells.get(`${t}|${e.role}`) ?? 0) + 1)
  return { topics: topicCounts(all).slice(0, maxTopics).map((t) => t.topic), count: (t, r) => cells.get(`${key(t)}|${r}`) ?? 0 }
}

export type Pair = { a: string; b: string; n: number }
/** Hai chủ đề cùng gắn trên một trích dẫn. */
export function topicPairs(all: Excerpt[], limit = 12): Pair[] {
  const m = new Map<string, Pair>()
  for (const e of all) {
    const ts = [...new Map((e.topics ?? []).map((t) => [key(t), normTopic(t)])).entries()].sort(([x], [y]) => x.localeCompare(y, 'vi'))
    for (let i = 0; i < ts.length; i++)
      for (let j = i + 1; j < ts.length; j++) {
        const k = `${ts[i][0]}|${ts[j][0]}`
        const cur = m.get(k)
        if (cur) cur.n++
        else m.set(k, { a: ts[i][1], b: ts[j][1], n: 1 })
      }
  }
  return [...m.values()].sort((x, y) => y.n - x.n || x.a.localeCompare(y.a, 'vi')).slice(0, limit)
}

export type TopicGap = { topic: string; n: number; books: number; missing: ExcerptRole[] }
/** Chủ đề còn mỏng: mới dựa vào một cuốn, hoặc chưa có định nghĩa hay ý kiến trái chiều (chỉ xét khi đã có phân loại vai trò). */
export function thinTopics(all: Excerpt[]): TopicGap[] {
  return topicCounts(all)
    .map(({ topic, n }) => {
      const mine = all.filter((e) => e.topics?.some((t) => sameTopic(t, topic)))
      const roles = new Set(mine.flatMap((e) => (e.role ? [e.role] : [])))
      const missing = roles.size ? (['dinh-nghia', 'phan-bien'] as const).filter((r) => !roles.has(r)) : []
      return { topic, n, books: new Set(mine.map((e) => e.bookId)).size, missing: [...missing] }
    })
    .filter((x) => x.books === 1 || x.missing.length > 0)
}

const STOP = new Set(
  'và của các những trong về với một cho là từ đến ở tại theo khi được bằng này đó như có không hay hoặc cũng để thì mà bởi qua trên dưới giữa sau trước vào ra lại còn đã đang sẽ sự việc cuộc nền tính cái chiếc người ta nó họ tôi chúng ấy nếu vì nên do đây đều chỉ rất hơn nhất mọi mỗi vậy thế nào gì ai đâu phải bị làm the and of in on for to a an is are as by with from at its their this that it be was were not or which but his her they we you i he she has have had will would can may one all more than so if no'.split(' '),
)
/** Từ đơn tiếng Việt mang ít nghĩa, nên so theo cặp chữ liền nhau có nghĩa. */
const terms = (s: string) => {
  const w = queryWords(s)
  const out = new Map<string, number>()
  for (let i = 0; i + 1 < w.length; i++) if (!STOP.has(w[i]) && !STOP.has(w[i + 1]) && w[i].length > 1 && w[i + 1].length > 1) out.set(`${w[i]} ${w[i + 1]}`, (out.get(`${w[i]} ${w[i + 1]}`) ?? 0) + 1)
  return out
}
export type Related = { a: Excerpt; b: Excerpt; score: number; shared: string[] }
/** Các cặp trích dẫn ở hai cuốn khác nhau dùng chung nhiều cụm từ hiếm. */
export function relatedQuotes(all: Excerpt[], limit = 10): Related[] {
  const docs = all.slice(-600).map((e) => ({ e, t: terms(e.text) }))
  const df = new Map<string, number>()
  for (const d of docs) for (const k of d.t.keys()) df.set(k, (df.get(k) ?? 0) + 1)
  const idf = (k: string) => Math.log(1 + docs.length / df.get(k)!)
  const norm = docs.map((d) => Math.sqrt([...d.t].reduce((n, [k, c]) => n + (c * idf(k)) ** 2, 0)) || 1)
  const out: Related[] = []
  for (let i = 0; i < docs.length; i++)
    for (let j = i + 1; j < docs.length; j++) {
      if (docs[i].e.bookId === docs[j].e.bookId) continue
      const shared = [...docs[i].t.keys()].filter((k) => docs[j].t.has(k))
      if (shared.length < 2) continue
      const score = shared.reduce((n, k) => n + docs[i].t.get(k)! * docs[j].t.get(k)! * idf(k) ** 2, 0) / (norm[i] * norm[j])
      if (score >= 0.08) out.push({ a: docs[i].e, b: docs[j].e, score, shared: shared.sort((x, y) => idf(y) - idf(x)).slice(0, 5) })
    }
  return out.sort((x, y) => y.score - x.score).slice(0, limit)
}

/** Gợi ý chủ đề từ chính nội dung đoạn trích: chủ đề đã dùng có mặt trong đoạn, rồi tới từ điển khái niệm. */
export function suggestTopics(text: string, known: string[], limit = 6): string[] {
  const hay = ` ${queryWords(text).join(' ')} `
  if (hay.length < 12) return []
  const has = (s: string) => {
    const w = queryWords(s)
    return w.length > 0 && hay.includes(` ${w.join(' ')} `)
  }
  const out = known.filter(has)
  for (const t of THEMES) {
    if (out.length >= limit) break
    const hit = [t.label, ...t.forms].some((f) => !f.startsWith('=') && f.length > 3 && has(f))
    if (hit && !out.some((x) => sameTopic(x, t.label))) out.push(known.find((k) => sameTopic(k, t.label)) ?? t.label)
  }
  return out.slice(0, limit)
}
