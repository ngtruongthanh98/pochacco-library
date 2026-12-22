import { nameToString, type Book } from '../types/book'
import { NAME_GROUPS } from './nameAliases'
import { groupEditions } from './editions'
import { THEMES } from './themes'

/**
 * Tìm sách trong thư viện cho một đề tài: nhận ra các khái niệm trong tên đề tài hoặc tóm tắt, mở rộng sang
 * từ đồng nghĩa và tác phẩm nền, rồi chấm điểm từng cuốn theo nhan đề, chủ đề, tên người, mô tả.
 * Chạy ngay trên máy, không gửi đề tài đi đâu.
 */

// ---------- Chuẩn hóa ----------
const TONES = /[\u0300\u0301\u0303\u0309\u0323]/g
/** Giữ dấu nhưng bỏ khác biệt chính tả: "tha hóa" = "tha hoá", "mỹ" = "mĩ". Kết quả có dấu cách ở hai đầu. */
export const viKey = (s: string) =>
  ` ${s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim()
    .split(' ')
    .map((w) => {
      const tone = w.match(TONES)?.[0] ?? ''
      return w.replace(TONES, '').replace(/([bcdđghklmnprstvx])y$/, '$1i') + tone
    })
    .join(' ')} `
const unmark = (k: string) => k.replace(/\p{M}/gu, '').replace(/đ/g, 'd')
const plain = (s: string) => unmark(viKey(s))
const hasMarks = (s: string) => /[\u0300-\u036f]/.test(s.normalize('NFD')) || /đ/i.test(s)

type Fields = { title: string; subjects: string; people: string; about: string }
type Row = { book: Book; raw: Fields; key: Fields; plain: Fields; order: number; group: string }
export type TopicIndex = {
  rows: Row[]
  /** Chủ đề và tên người có trong thư viện, để nhận ra cụm từ trong đề tài. */
  vocab: Map<string, { label: string; kind: 'subject' | 'person' }>
  vocabPlain: Map<string, string>
}

const each = (f: Fields, fn: (s: string) => string): Fields => ({ title: fn(f.title), subjects: fn(f.subjects), people: fn(f.people), about: fn(f.about) })
const JUNK = /cần kiểm tra|chưa rõ/i

const built = new WeakMap<Book[], TopicIndex>()

export function buildTopicIndex(books: Book[]): TopicIndex {
  const ready = built.get(books)
  if (ready) return ready
  const owned = books.filter((b) => b.status !== 'wishlist')
  const groupOf = new Map<string, string>()
  groupEditions(owned).forEach((g) => g.length > 1 && g.forEach((b) => groupOf.set(b.id, `ed:${g[0].id}`)))
  const vocab: TopicIndex['vocab'] = new Map()
  const rows = owned.map((book, order) => {
    const people = [...(book.authors ?? []), ...(book.translators ?? []), ...(book.editors ?? [])].map(nameToString)
    for (const s of [...(book.subjects ?? []), ...(book.series ? [book.series] : [])]) {
      const k = viKey(s)
      if (!JUNK.test(s) && k.trim().length >= 4 && !vocab.has(k)) vocab.set(k, { label: s, kind: 'subject' })
    }
    for (const p of (book.authors ?? []).map(nameToString)) {
      const k = viKey(p)
      const ws = k.trim().split(' ')
      if (ws.length >= 2) {
        if (!vocab.has(k)) vocab.set(k, { label: p, kind: 'person' })
        // Người nước ngoài thường chỉ được gọi bằng họ: "theo Feenberg", "Heidegger".
        const last = ws.at(-1)!
        if (!hasMarks(p) && last.length >= 4 && !vocab.has(` ${last} `)) vocab.set(` ${last} `, { label: p.trim().split(/\s+/).at(-1)!, kind: 'person' })
      }
    }
    const raw: Fields = {
      title: [book.title, book.subtitle, book.originalTitle].filter(Boolean).join(' ; '),
      subjects: [...(book.subjects ?? []), ...(book.tags ?? []), book.series ?? ''].join(' ; '),
      people: people.join(' ; '),
      about: book.description ?? '',
    }
    const key = each(raw, viKey)
    return {
      book, raw, order,
      key,
      plain: each(key, unmark),
      group: (book.series ? `bo:${plain(book.series)}` : undefined) ?? groupOf.get(book.id) ?? `nd:${plain(book.title)}|${plain(people[0] ?? '')}`,
    }
  })
  const vocabPlain = new Map<string, string>()
  for (const k of vocab.keys()) {
    const p = unmark(k)
    if (!vocabPlain.has(p)) vocabPlain.set(p, k)
  }
  const out = { rows, vocab, vocabPlain }
  built.set(books, out)
  return out
}

// ---------- Nhận ra khái niệm ----------
export type Concept = {
  id: string
  label: string
  forms: string[]
  near: string[]
  /** Khái niệm quá rộng (Việt Nam, xã hội...): chỉ cộng thêm điểm, không tự kéo sách vào kết quả. */
  broad: boolean
  origin: 'theme' | 'library' | 'text' | 'user'
}

const BROAD = new Set(
  ['việt nam', 'xã hội', 'con người', 'văn hóa', 'lịch sử', 'triết học', 'kinh tế', 'chính trị', 'khoa học', 'công nghệ', 'thế giới', 'tư tưởng', 'phát triển', 'tư duy', 'đời sống', 'hiện đại', 'lý luận', 'vietnam', 'philosophy', 'history', 'society', 'culture', 'technology', 'pháp luật', 'phương đông', 'phương tây', 'nghệ thuật', 'văn học', 'tôn giáo', 'giáo dục', 'châu á', 'trung quốc', 'chính sách', 'mô hình', 'nhận thức', 'kiến tạo', 'ngôn ngữ', 'language', 'giá trị', 'quản lý', 'xây dựng', 'tổ chức'].map(viKey),
)
// Chữ đệm hay gặp trong tên bài, không phải nội dung.
const FILLER = [
  'quan điểm', 'ý nghĩa', 'hiện nay', 'thời kỳ', 'bối cảnh', 'kỷ nguyên', 'vấn đề', 'vai trò', 'cơ sở lý luận', 'vận dụng', 'nghiên cứu', 'một số', 'giải pháp', 'thực trạng', 'thực tiễn',
  'góc nhìn', 'tiếp cận', 'câu hỏi', 'nguy cơ', 'thách thức', 'cơ hội', 'đương đại', 'trường hợp', 'bài học', 'kinh nghiệm', 'nhìn từ', 'trong điều kiện', 'đối với', 'giai đoạn', 'sự biến đổi', 'mối quan hệ',
  'chủ nghĩa', 'thời đại', 'bản chất', 'tư cách', 'nguồn', 'đặc điểm', 'khái niệm', 'lý thuyết', 'hai mươi', 'ngành', 'đặt ra', 'đánh giá', 'phân tích', 'so sánh', 'thế kỷ', 'dưới góc độ', 'theo quan điểm', 'tác động', 'ảnh hưởng', 'quá trình', 'nội dung', 'từ khóa', 'tóm tắt', 'bài viết', 'case study', 'the role of', 'introduction',
].map(viKey)
const STOP = new Set(
  viKey('và của các những trong về với một cho là từ đến ở tại theo khi được bằng này đó như có không hay hoặc cũng để thì mà bởi qua trên dưới giữa sau trước vào ra lại còn đã đang sẽ sự việc cuộc nền tính cái chiếc người ta nó họ tôi năm the and of in on for to a an is are as by with from at its their this that into toward towards between under new')
    .trim()
    .split(' '),
)

const themeByForm = new Map<string, (typeof THEMES)[number]>()
for (const t of THEMES) for (const f of [t.label, ...t.forms]) if (!f.startsWith('=')) themeByForm.set(viKey(f), themeByForm.get(viKey(f)) ?? t)
const themePlain = new Map([...themeByForm].map(([k, t]) => [unmark(k), t]))

const fromTheme = (t: (typeof THEMES)[number]): Concept => ({ id: `kn:${t.label}`, label: t.label, forms: t.forms, near: t.near ?? [], broad: false, origin: 'theme' })

/** Khái niệm do người dùng gõ thêm: dùng từ điển nếu có, không thì tìm đúng cụm đó. */
export function conceptOf(text: string): Concept {
  const label = text.trim().replace(/\s+/g, ' ')
  const theme = themeByForm.get(viKey(label)) ?? (hasMarks(label) ? undefined : themePlain.get(plain(label))) ?? THEMES.find((t) => t.forms.includes(`=${label}`))
  if (theme) return fromTheme(theme)
  const person = NAME_GROUPS.find((g) => g.person && g.match.test(label.normalize('NFC')) && label.split(' ').length <= 3)
  if (person) return { id: `ng:${person.forms[0]}`, label: person.forms[0], forms: person.forms, near: [], broad: false, origin: 'user' }
  return { id: `gõ:${viKey(label).trim()}`, label, forms: [label], near: [], broad: false, origin: 'user' }
}

export type Analysis = { concepts: Concept[]; /** Cụm trong đề tài mà thư viện không có cuốn nào nhắc tới */ missing: string[] }

export function analyseTopic(text: string, ix: TopicIndex): Analysis {
  const raw = text.normalize('NFC').slice(0, 4000)
  const marked = hasMarks(raw)
  const norm = marked ? viKey : plain
  const themes = marked ? themeByForm : themePlain
  const concepts = new Map<string, Concept>()
  const add = (c: Concept) => {
    if (!concepts.has(c.id)) concepts.set(c.id, c)
  }
  for (const t of THEMES) if (t.forms.some((f) => f.startsWith('=') && rawHas(raw, f.slice(1)))) add(fromTheme(t))
  for (const g of NAME_GROUPS)
    if (g.person && g.match.test(raw)) add({ id: `ng:${g.forms[0]}`, label: g.forms[0], forms: g.forms, near: [], broad: false, origin: 'library' })

  const missing: string[] = []
  // Từng vế câu một, để cụm từ không vắt qua dấu câu.
  for (const clause of raw.split(/[.,;:!?()[\]"“”'‘’\n/–—]|\s-\s/)) {
    const words = clause.trim().split(/\s+/).filter(Boolean)
    const keys = words.map((w) => norm(w).trim())
    const used = keys.map((k) => !k)
    const at = (i: number, n: number) => ` ${keys.slice(i, i + n).join(' ')} `
    const free = (i: number, n: number) => used.slice(i, i + n).every((u) => !u)
    const take = (i: number, n: number) => used.fill(true, i, i + n)
    const fillers = new Set(marked ? FILLER : FILLER.map(unmark))
    for (let n = Math.min(8, words.length); n >= 1; n--)
      for (let i = 0; i + n <= words.length; i++) {
        if (!free(i, n)) continue
        const k = at(i, n)
        const theme = themes.get(k)
        if (theme && (n > 1 || k.trim().length >= 5)) {
          add(fromTheme(theme))
          take(i, n)
          continue
        }
        const vk = marked ? k : ix.vocabPlain.get(k)
        const v = vk ? ix.vocab.get(vk) : undefined
        // Một chữ đơn chỉ nhận khi là họ người viết hoa ("Heidegger"), tránh khớp nhầm từ thường.
        if (v && (n > 1 || (v.kind === 'person' && /^\p{Lu}/u.test(words[i])))) {
          const isAlias = NAME_GROUPS.some((g) => g.person && g.match.test(v.label.normalize('NFC')) && v.label.split(/\s+/).length <= 3)
          // "Tha hóa lao động" là chủ đề có sẵn nhưng gồm hai khái niệm có từ điển riêng: tách ra để tìm được rộng hơn.
          // "Phân công lao động" chỉ chứa một: giữ nguyên cụm, khái niệm bên trong tính là liền kề.
          const inner = new Set<(typeof THEMES)[number]>()
          for (let m = n - 1; m >= 2; m--)
            for (let j = i; j + m <= i + n; j++) {
              const t = themes.get(at(j, m))
              if (t) inner.add(t)
            }
          if (inner.size >= 2) inner.forEach((t) => add(fromTheme(t)))
          else if (!isAlias) add({ id: `tv:${vk!.trim()}`, label: v.label, forms: [v.label], near: [...inner].flatMap((t) => t.forms), broad: BROAD.has(vk!), origin: 'library' })
          take(i, n)
          continue
        }
        if (fillers.has(k)) take(i, n)
        else if (n > 1 && [...BROAD].some((b) => norm(b) === k)) {
          add({ id: `tv:${k.trim()}`, label: words.slice(i, i + n).join(' '), forms: [words.slice(i, i + n).join(' ')], near: [], broad: true, origin: 'text' })
          take(i, n)
        }
      }
    // Phần còn lại: cụm hai, ba chữ liền nhau có trong nhan đề sách nào đó.
    for (let i = 0; i < words.length; i++) {
      if (used[i] || STOP.has(keys[i])) continue
      let done = false
      for (const n of [3, 2]) {
        if (i + n > words.length || !free(i, n) || STOP.has(keys[i + n - 1])) continue
        const k = at(i, n)
        const df = ix.rows.reduce((c, r) => c + Number((marked ? r.key : r.plain).title.includes(k)), 0)
        if (df > 0 && df <= ix.rows.length * 0.03) {
          const label = words.slice(i, i + n).join(' ')
          add({ id: `cụm:${k.trim()}`, label, forms: [label], near: [], broad: false, origin: 'text' })
          take(i, n)
          done = true
          break
        }
      }
      // Tên riêng nước ngoài hoặc thuật ngữ không có trong thư viện: báo để biết chỗ thiếu.
      if (!done && /^\p{Lu}[a-z]{3,}$/u.test(words[i]) && !NAME_GROUPS.some((g) => g.match.test(words[i])) && (i > 0 || words.length <= 2)) {
        // Gom cả tên: "Andrew Feenberg".
        let j = i + 1
        while (j < words.length && !used[j] && /^\p{Lu}[a-z]{2,}$/u.test(words[j])) j++
        missing.push(words.slice(i, j).join(' '))
        take(i, j - i)
      }
    }
  }
  // "AI tạo sinh" đã bao gồm "Trí tuệ nhân tạo": giữ mục hẹp hơn để không tính điểm hai lần.
  const inside = new Set([...concepts.values()].map((c) => THEMES.find((t) => `kn:${t.label}` === c.id)?.within).filter(Boolean).map((l) => `kn:${l}`))
  return { concepts: [...concepts.values()].filter((c) => !inside.has(c.id)), missing: [...new Set(missing)] }
}

// ---------- Chấm điểm ----------
const rawHas = (s: string, w: string) => new RegExp(`(?<![\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'u').test(s)

type Matcher = (r: Row, f: keyof Fields) => boolean
const matcher = (forms: string[]): Matcher => {
  const cased = forms.filter((f) => f.startsWith('=')).map((f) => f.slice(1))
  const keys = forms.filter((f) => !f.startsWith('=')).map((f) => (hasMarks(f) ? { k: viKey(f), marked: true } : { k: plain(f), marked: false }))
  return (r, f) => keys.some(({ k, marked }) => (marked ? r.key : r.plain)[f].includes(k)) || cased.some((w) => rawHas(r.raw[f], w))
}

const FIELD_W: Record<keyof Fields, number> = { title: 1, subjects: 0.85, people: 0.8, about: 0.4 }
const FIELD_NAME: Record<keyof Fields, string> = { title: 'nhan đề', subjects: 'chủ đề', people: 'tác giả', about: 'mô tả' }

export type Match = { concept: string; label: string; where: string; near: boolean }
export type Found = { book: Book; score: number; matches: Match[]; /** Các tập hoặc ấn bản khác của cùng bộ cũng khớp */ more: Book[] }
export type TopicResult = {
  /** Khớp từ hai khái niệm trở lên */
  core: Found[]
  /** Còn lại, theo từng khái niệm */
  byConcept: { concept: Concept; items: Found[] }[]
  /** Khái niệm không có cuốn nào */
  empty: Concept[]
  total: number
}

export function findByTopic(concepts: Concept[], ix: TopicIndex): TopicResult {
  const compiled = concepts.map((c) => ({ c, direct: matcher(c.forms), near: matcher(c.near) }))
  const hits = new Map<Row, { s: number; m: Match; broad: boolean }[]>()
  const fields = Object.keys(FIELD_W) as (keyof Fields)[]
  for (const { c, direct, near } of compiled) {
    const found: { r: Row; s: number; m: Match }[] = []
    for (const r of ix.rows) {
      const f = fields.find((x) => direct(r, x))
      if (f) found.push({ r, s: FIELD_W[f], m: { concept: c.id, label: c.label, where: FIELD_NAME[f], near: false } })
      else {
        // Khái niệm liền kề chỉ tính ở nhan đề và chủ đề; tên người trong danh sách liền kề tính cả ở tác giả.
        const g = (['title', 'subjects', 'people'] as const).find((x) => near(r, x))
        if (g) found.push({ r, s: FIELD_W[g] * 0.45, m: { concept: c.id, label: c.label, where: FIELD_NAME[g], near: true } })
      }
    }
    // Khái niệm càng hiếm trong thư viện thì càng đáng giá.
    const w = Math.log(1 + ix.rows.length / Math.max(3, found.length)) / Math.log(1 + ix.rows.length / 3)
    for (const { r, s, m } of found) hits.set(r, [...(hits.get(r) ?? []), { s: s * (0.4 + w) * (c.broad ? 0.25 : 1), m, broad: c.broad }])
  }
  const scored: (Found & { row: Row; strong: number })[] = []
  for (const [row, hs] of hits) {
    const real = hs.filter((h) => !h.broad)
    // Chỉ khớp khái niệm rộng thì không tính, trừ khi đề tài chỉ có khái niệm rộng.
    if (!real.length && concepts.some((c) => !c.broad)) continue
    const n = real.length || 1
    const score = hs.reduce((a, h) => a + h.s, 0) * (1 + 0.5 * (n - 1))
    scored.push({ book: row.book, row, score, matches: hs.sort((a, b) => b.s - a.s).map((h) => h.m), more: [], strong: real.filter((h) => !h.m.near).length })
  }
  scored.sort((a, b) => b.score - a.score || (b.book.year ?? 0) - (a.book.year ?? 0) || a.row.order - b.row.order)
  // Gộp các tập, các ấn bản của cùng một bộ vào cuốn điểm cao nhất, để bộ 50 tập không lấp hết danh sách.
  const lead = new Map<string, (typeof scored)[number]>()
  const list = scored.filter((x) => {
    const first = lead.get(x.row.group)
    if (first) {
      first.more.push(x.book)
      return false
    }
    lead.set(x.row.group, x)
    return true
  })
  const strip = ({ book, score, matches, more }: Found): Found => ({ book, score, matches, more })
  const narrow = concepts.filter((c) => !c.broad)
  const distinct = (x: Found) => new Set(x.matches.filter((m) => narrow.some((c) => c.id === m.concept)).map((m) => m.concept)).size
  // Phải có ít nhất một khái niệm khớp trực tiếp, không phải toàn khớp qua khái niệm liền kề.
  const core = narrow.length >= 2 ? list.filter((x) => distinct(x) >= 2 && x.strong >= 1).slice(0, 40) : []
  const inCore = new Set(core.map((x) => x.book.id))
  const groups = narrow.length ? narrow : concepts
  const byConcept = groups
    .map((concept) => ({
      concept,
      items: list
        .filter((x) => !inCore.has(x.book.id) && x.matches.some((m) => m.concept === concept.id))
        .sort((a, b) => Number(a.matches.find((m) => m.concept === concept.id)!.near) - Number(b.matches.find((m) => m.concept === concept.id)!.near) || b.score - a.score)
        .map(strip),
    }))
    .filter((g) => g.items.length)
  const empty = groups.filter((c) => !scored.some((x) => x.matches.some((m) => m.concept === c.id)))
  return { core: core.map(strip), byConcept, empty, total: list.length }
}
