// Bàn viết: phần viết của từng bài. Mỗi bài dùng chung mã với danh mục tài liệu (config/reflists.json),
// và nằm ở một tệp riêng config/ban-viet-<mã>.json để sửa bài này không phải ghi lại bài khác.
import type { Book } from '../types/book'
import type { Excerpt } from '../types/excerpt'
import { pageLabel } from './cite'
import { inTextPage, quoteProblems, wordFile } from './quoteExport'
import type { RefList } from './refLists'
import { bibKey, buildReferences, checkBook, type StyleId } from './references'

export const DESK_STATUS = [
  { key: 'idea', label: 'Lên ý tưởng' },
  { key: 'writing', label: 'Đang viết' },
  { key: 'sent', label: 'Đã nộp' },
  { key: 'review', label: 'Sửa theo phản biện' },
  { key: 'done', label: 'Đã xong' },
] as const
export type DeskStatus = (typeof DESK_STATUS)[number]['key']
export const statusLabel = (s: DeskStatus) => DESK_STATUS.find((x) => x.key === s)?.label ?? s
/** Còn phải lo hạn nộp: đang nghĩ, đang viết hoặc đang sửa. */
export const isOpen = (s: DeskStatus) => s === 'idea' || s === 'writing' || s === 'review'

export type Section = {
  id: string
  title: string
  level: 1 | 2 | 3
  text: string
  /** Ý cần viết, lấy từ dàn ý; không đưa vào bản xuất */
  note?: string
  /** Số từ dự định */
  target?: number
  /** Trích dẫn định dùng ở mục này */
  quotes?: string[]
}
/** why: đọc cuốn này để làm gì; section: mục định dùng */
export type DeskBook = { why?: string; section?: string }
export type DeskTask = { id: string; text: string; done?: boolean }
export type Desk = {
  v: 1
  id: string
  name: string
  status: DeskStatus
  venue?: string
  /** Hạn nộp, dạng 2027-01-31 */
  deadline?: string
  /** Giới hạn số từ */
  limit?: number
  abstract?: string
  keywords?: string
  /** Đánh số đề mục khi xuất */
  heads: boolean
  sections: Section[]
  /** Ghi chú cho từng cuốn trong danh mục của bài */
  books: Record<string, DeskBook>
  /** Mã dẫn nguồn trong bài → id sách */
  keys: Record<string, string>
  tasks: DeskTask[]
  updatedAt: string
}

export const newId = () => Math.random().toString(36).slice(2, 9)
export const emptyDesk = (id: string, name: string): Desk => ({ v: 1, id, name, status: 'idea', heads: true, sections: [], books: {}, keys: {}, tasks: [], updatedAt: '' })
export const newSection = (title = '', level: Section['level'] = 1, note?: string): Section => ({ id: newId(), title, level, text: '', ...(note ? { note } : {}) })

/** Tệp cũ hoặc bị sửa tay thiếu trường thì điền cho đủ. */
export function readDesk(raw: unknown, id: string): Desk | null {
  if (!raw || typeof raw !== 'object') return null
  const d = raw as Partial<Desk>
  const base = emptyDesk(id, typeof d.name === 'string' ? d.name : 'Bài chưa đặt tên')
  return {
    ...base,
    ...d,
    id,
    v: 1,
    status: DESK_STATUS.some((s) => s.key === d.status) ? d.status! : 'idea',
    heads: d.heads !== false,
    sections: (Array.isArray(d.sections) ? d.sections : []).filter((s) => s && s.id).map((s) => ({ ...s, title: s.title ?? '', text: s.text ?? '', level: s.level === 2 || s.level === 3 ? s.level : 1 })),
    books: d.books && typeof d.books === 'object' ? d.books : {},
    keys: d.keys && typeof d.keys === 'object' ? d.keys : {},
    tasks: Array.isArray(d.tasks) ? d.tasks : [],
    updatedAt: d.updatedAt ?? '',
  }
}

// ---------- Dàn ý ----------

export const TEMPLATES: { name: string; outline: string }[] = [
  { name: 'Bài hội thảo', outline: '1. Đặt vấn đề\n- Vì sao vấn đề này đáng bàn lúc này\n- Câu hỏi và luận điểm chính\n2. Cơ sở lý luận\n3. Nội dung nghiên cứu\n3.1. Luận điểm thứ nhất\n3.2. Luận điểm thứ hai\n3.3. Trao đổi với ý kiến khác\n4. Kết luận\n- Điều bài đã làm được, giới hạn, hướng tiếp theo' },
  { name: 'Bài tạp chí', outline: '1. Mở đầu\n2. Tổng quan nghiên cứu\n- Ai đã nói gì, còn khoảng trống nào\n3. Khung lý thuyết và phương pháp\n4. Kết quả và thảo luận\n4.1. Phát hiện chính\n4.2. Thảo luận\n5. Kết luận' },
  { name: 'Bài tiếng Anh', outline: '1. Introduction\n2. Literature Review\n3. Theoretical Framework\n4. Discussion\n5. Conclusion' },
]

/** Đọc dàn ý dán vào: "1.", "1.1.", "I.", "a)", "#", hoặc thụt dòng là đề mục; dòng gạch đầu dòng là ý của mục phía trên. */
export function parseOutline(raw: string): Section[] {
  const out: Section[] = []
  const roman = /^(?:[IVX]+)[.)]\s+/
  const lines = raw.replace(/\r/g, '').split('\n').filter((l) => l.trim())
  const numbered = lines.some((l) => /^\s*(?:\d+[.)]|#|[IVX]+[.)])/.test(l))
  const hasRoman = lines.some((l) => roman.test(l.trim()))
  for (const line of lines) {
    const t = line.trim().replace(/\t+/g, ' ')
    const indent = line.match(/^[\t ]*/)![0].replace(/\t/g, '    ').length
    const bullet = t.match(/^[-–—•*+]\s+(.*)$/)
    let m: RegExpMatchArray | null
    let level = 0
    let title = t
    if (bullet) {
      const last = out[out.length - 1]
      if (last) last.note = [last.note, bullet[1]].filter(Boolean).join('\n')
      else out.push(newSection(bullet[1]))
      continue
    }
    if ((m = t.match(/^(#{1,6})\s+(.*)$/))) [level, title] = [m[1].length, m[2]]
    else if ((m = t.match(/^(\d+(?:\.\d+)*)[.)]?\s+(.*)$/)) && (m[1].includes('.') || /^\d+[.)]/.test(t))) [level, title] = [m[1].split('.').length + (hasRoman ? 1 : 0), m[2]]
    else if (roman.test(t)) [level, title] = [1, t.replace(roman, '')]
    else if ((m = t.match(/^[a-zđ][.)]\s+(.*)$/))) [level, title] = [(out.length ? out[out.length - 1].level : 1) === 1 ? 2 : 3, m[1]]
    else if (/^(chương|phần)\s/i.test(t)) level = 1
    else if (!numbered) level = 1 + Math.floor(indent / 2)
    else {
      // Trong dàn ý có đánh số, dòng không số là ý của mục phía trên.
      const last = out[out.length - 1]
      if (last) {
        last.note = [last.note, t].filter(Boolean).join('\n')
        continue
      }
      level = 1
    }
    out.push(newSection(title.trim(), Math.min(3, Math.max(1, level)) as Section['level']))
  }
  return out
}

/** Số đề mục "2.1." theo cấp. */
export function headNumbers(sections: Pick<Section, 'level'>[]): string[] {
  const n = [0, 0, 0]
  return sections.map((s) => {
    n[s.level - 1]++
    for (let i = s.level; i < 3; i++) n[i] = 0
    // Mục con đứng đầu bài, chưa có mục cha
    for (let i = 0; i < s.level - 1; i++) if (!n[i]) n[i] = 1
    return `${n.slice(0, s.level).join('.')}.`
  })
}

// ---------- Dẫn nguồn trong phần viết ----------

/** [@mac1995tu, tr. 45] hoặc [@a, tr. 3; @b]: đổi thành dẫn nguồn theo kiểu của bài khi xem trước và xuất. */
export const CITE = /\[(@[a-z0-9]+(?:,[^\];]*)?(?:;\s*@[a-z0-9]+(?:,[^\];]*)?)*)\]/g
export type Cite = { key: string; page?: string; pageSource?: 'ebook' }
export const parseCite = (inner: string): Cite[] =>
  inner.split(';').map((x) => {
    const [k, ...rest] = x.trim().split(',')
    const where = rest.join(',').trim()
    const page = where.replace(/^(?:tr|pp?)\.?\s*/i, '').replace(/\s*\(?pdf\)?$/i, '').trim()
    return { key: k.slice(1), ...(page ? { page } : {}), ...(page && /pdf\)?$/i.test(where) ? { pageSource: 'ebook' as const } : {}) }
  })
export const citesIn = (text: string): Cite[] => [...text.matchAll(CITE)].flatMap((m) => parseCite(m[1]))

/** Mã của một cuốn trong bài; chưa có thì đặt mã mới, không trùng. */
export function keyFor(desk: Desk, book: Book): { key: string; desk: Desk } {
  const old = Object.entries(desk.keys).find(([, id]) => id === book.id)
  if (old) return { key: old[0], desk }
  const stem = bibKey(book).slice(0, 26) || 'sach'
  let key = stem
  for (let i = 0; desk.keys[key]; i++) key = `${stem}${String.fromCharCode(98 + (i % 24))}${i >= 24 ? i : ''}`
  return { key, desk: { ...desk, keys: { ...desk.keys, [key]: book.id } } }
}
export const citeToken = (key: string, ex?: Pick<Excerpt, 'page' | 'pageSource'>) =>
  `[@${key}${ex?.page?.trim() ? `, ${pageLabel(ex.page.replace(/[;\]]/g, ','))}${ex.pageSource === 'ebook' ? ' PDF' : ''}` : ''}]`
export const quoteToken = (key: string, ex: Excerpt) => `“${ex.text.trim().replace(/\s*\n\s*/g, ' ')}” ${citeToken(key, ex)}`

export const wordCount = (text: string) => (text.replace(CITE, ' ').match(/[\p{L}\p{N}][^\s]*/gu) ?? []).length
export const deskWords = (d: Desk) => d.sections.reduce((n, s) => n + wordCount(s.text), 0)

/** Đổi ngoặc kép thẳng thành ngoặc cong “ ”. */
export const curly = (s: string) => s.replace(/"/g, (_m, i: number) => (i === 0 || /[\s([{“‘–—/]/.test(s[i - 1]) ? '“' : '”'))

// ---------- Xuất ----------

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const styleOf = (list: Pick<RefList, 'style'>): StyleId => (list.style === 'bibtex' ? 'vn' : list.style)

/** Các cuốn được dẫn trong bài, theo thứ tự xuất hiện. */
export function citedBooks(desk: Desk): string[] {
  const ids = desk.sections.flatMap((s) => citesIn(s.text)).map((c) => desk.keys[c.key]).filter(Boolean)
  return [...new Set(ids)]
}

export function exportDesk(desk: Desk, list: Pick<RefList, 'style' | 'numbered' | 'books'>, books: Map<string, Book>, all = false): { html: string; text: string } {
  const style = styleOf(list)
  const ids = new Set([...citedBooks(desk), ...(all ? list.books : [])])
  const refs = buildReferences([...ids].map((id) => books.get(id)).filter((b): b is Book => !!b), style)
  const useNum = list.numbered && style === 'vn'
  const num = new Map(refs.map((r, i) => [r.book.id, i + 1]))
  const cite = (inner: string) => {
    const parts = parseCite(inner).map((c) => {
      const b = books.get(desk.keys[c.key] ?? '')
      return b ? inTextPage(b, style, c, useNum ? num.get(b.id) : undefined) : `[thiếu nguồn: ${c.key}]`
    })
    const open = parts[0][0]
    const same = parts.length > 1 && parts.every((p) => p[0] === open && !p.startsWith('[thiếu'))
    return same ? `${open}${parts.map((p) => p.slice(1, -1)).join('; ')}${open === '(' ? ')' : ']'}` : parts.join(' ')
  }
  const plain = (t: string) => curly(t).replace(CITE, (_, inner: string) => cite(inner))
  const paras = (t: string) => plain(t).split('\n').map((p) => p.trim()).filter(Boolean)
  const rich = (p: string) => esc(p).replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\s][^*\n]*)\*/g, '$1<i>$2</i>')
  const bare = (p: string) => p.replace(/\*\*([^*\n]+)\*\*/g, '$1').replace(/(^|[^*])\*([^*\s][^*\n]*)\*/g, '$1$2')
  const vn = style === 'vn'
  const heads = headNumbers(desk.sections)
  const text: string[] = [desk.name, '']
  let html = `<h1 style="text-align:center;font-size:15pt">${esc(curly(desk.name))}</h1>`
  if (desk.abstract?.trim()) {
    const ps = paras(desk.abstract)
    text.push(`${vn ? 'Tóm tắt' : 'Abstract'}: ${ps.map(bare).join('\n')}`, '')
    html += ps.map((p, i) => `<p style="text-align:justify">${i ? '' : `<b>${vn ? 'Tóm tắt' : 'Abstract'}:</b> `}${rich(p)}</p>`).join('')
  }
  if (desk.keywords?.trim()) {
    text.push(`${vn ? 'Từ khóa' : 'Keywords'}: ${desk.keywords.trim()}`, '')
    html += `<p><b>${vn ? 'Từ khóa' : 'Keywords'}:</b> ${esc(desk.keywords.trim())}</p>`
  }
  desk.sections.forEach((s, i) => {
    const title = `${desk.heads ? `${heads[i]} ` : ''}${curly(s.title.trim())}`.trim()
    const ps = paras(s.text)
    if (title) {
      text.push(title, '')
      const h = s.level + 1
      html += `<h${h} style="font-size:13pt;${s.level === 3 ? 'font-weight:normal;font-style:italic' : s.level === 2 ? 'font-style:italic' : ''}">${esc(title)}</h${h}>`
    }
    if (ps.length) text.push(...ps.flatMap((p) => [bare(p), '']))
    html += ps.map((p) => `<p style="text-align:justify;text-indent:0.4in;margin:0 0 6pt 0">${rich(p)}</p>`).join('')
  })
  if (refs.length) {
    const head = vn ? 'Tài liệu tham khảo' : 'References'
    const mixed = vn && refs.some((r) => r.vi) && refs.some((r) => !r.vi)
    text.push(head)
    html += `<h2 style="font-size:13pt">${head}</h2>`
    refs.forEach((r, i) => {
      const group = mixed && (i === 0 || refs[i - 1].vi !== r.vi) ? (r.vi ? 'Tài liệu tiếng Việt' : 'Tài liệu tiếng nước ngoài') : null
      if (group) {
        text.push(group)
        html += `<p><b>${group}</b></p>`
      }
      text.push(`${useNum ? `[${i + 1}] ` : ''}${r.text}`)
      html += `<p style="margin:0 0 6pt 0;${useNum ? '' : 'padding-left:0.5in;text-indent:-0.5in;'}">${useNum ? `[${i + 1}] ` : ''}${r.html}</p>`
    })
  }
  return { html, text: text.join('\n').replace(/\n{3,}/g, '\n\n') }
}
export const deskWord = (desk: Desk, html: string) => wordFile(desk.name, html)

// ---------- Soát trước khi nộp ----------

export type Check = { level: 'error' | 'warn' | 'info'; text: string; section?: string; books?: string[]; quotes?: string[]; fix?: 'add-books' }
const flat = (s: string) => curly(s).normalize('NFC').toLocaleLowerCase('vi').replace(/[“”‘’'"*]/g, '').replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim()

/** Trích dẫn đã nằm trong phần viết chưa, và có bị sửa chữ so với bản lưu không. */
export function quoteUse(ex: Excerpt, desk: Desk): { section: string; exact: boolean } | null {
  const full = flat(ex.text)
  const probe = full.split(' ').slice(0, 8).join(' ')
  if (!probe) return null
  let near: string | null = null
  for (const s of desk.sections) {
    const t = flat(s.text)
    if (t.includes(full)) return { section: s.id, exact: true }
    if (!near && probe.length > 15 && t.includes(probe)) near = s.id
  }
  return near ? { section: near, exact: false } : null
}

export function checkDesk(desk: Desk, list: Pick<RefList, 'style' | 'books'>, books: Map<string, Book>, excerpts: Excerpt[]): Check[] {
  const out: Check[] = []
  const heads = headNumbers(desk.sections)
  const label = (s: Section, i: number) => `${heads[i]} ${s.title || 'chưa đặt tên'}`
  desk.sections.forEach((s, i) => {
    const lost = [...new Set(citesIn(s.text).filter((c) => !books.has(desk.keys[c.key] ?? '')).map((c) => c.key))]
    if (lost.length) out.push({ level: 'error', section: s.id, text: `Mục “${label(s, i)}” dẫn mã không còn trong thư viện: ${lost.join(', ')}.` })
    // Trích nguyên văn mà quên số trang
    const bare = [...s.text.matchAll(/[”"]\s*\[@([a-z0-9]+)\]/g)].map((m) => m[1])
    if (bare.length) out.push({ level: 'warn', section: s.id, text: `Mục “${label(s, i)}” có ${bare.length} câu trích nguyên văn chưa ghi số trang.` })
    const rough = s.text.match(/\bTODO\b|\?\?\?|\[\s*\.{3}\s*\]|\[…\]\s*$/g)
    if (rough) out.push({ level: 'warn', section: s.id, text: `Mục “${label(s, i)}” còn chỗ đánh dấu viết tiếp (${rough[0].trim()}).` })
    const leaf = !desk.sections[i + 1] || desk.sections[i + 1].level <= s.level
    if (leaf && !s.text.trim()) out.push({ level: 'warn', section: s.id, text: `Mục “${label(s, i)}” chưa viết.` })
  })
  const cited = citedBooks(desk)
  const missing = cited.filter((id) => books.has(id) && !list.books.includes(id))
  if (missing.length) out.push({ level: 'warn', books: missing, fix: 'add-books', text: `${missing.length} cuốn được dẫn trong bài nhưng chưa có trong danh mục của bài.` })
  const lacking = cited.filter((id) => books.has(id) && checkBook(books.get(id)!, styleOf(list)).some((x) => x.level === 'error'))
  if (lacking.length) out.push({ level: 'error', books: lacking, text: `${lacking.length} cuốn được dẫn còn thiếu thông tin bắt buộc.` })
  const mine = excerpts.filter((e) => e.papers?.includes(desk.id) || cited.includes(e.bookId))
  const used = mine.map((e) => ({ e, u: quoteUse(e, desk) })).filter((x) => x.u)
  const changed = used.filter((x) => !x.u!.exact)
  if (changed.length) out.push({ level: 'warn', section: changed[0].u!.section, quotes: changed.map((x) => x.e.id), text: `${changed.length} trích dẫn trong bài khác chữ so với bản đã lưu, nên so lại hoặc thêm dấu […].` })
  for (const p of quoteProblems(used.map((x) => x.e), books, styleOf(list)))
    if (p.key !== 'book') out.push({ level: p.key === 'check' ? 'info' : 'warn', quotes: p.ids, text: `${p.ids.length} trích dẫn dùng trong bài ${p.label}.` })
  const words = deskWords(desk)
  if (desk.limit && words > desk.limit) out.push({ level: 'error', text: `Bài dài ${words.toLocaleString('vi-VN')} từ, vượt giới hạn ${(words - desk.limit).toLocaleString('vi-VN')} từ.` })
  const unused = list.books.filter((id) => books.has(id) && !cited.includes(id))
  if (unused.length && cited.length) out.push({ level: 'info', books: unused, text: `${unused.length} cuốn trong danh mục chưa được dẫn.` })
  if (words > 0 && !desk.abstract?.trim()) out.push({ level: 'info', text: 'Chưa có tóm tắt.' })
  const order = { error: 0, warn: 1, info: 2 }
  return out.sort((a, b) => order[a.level] - order[b.level])
}

// ---------- Hạn nộp ----------

/** Số ngày còn lại theo lịch trên máy: 0 là hôm nay, âm là đã qua. */
export function daysLeft(deadline: string, now = new Date()): number {
  const [y, m, d] = deadline.split('-').map(Number)
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86_400_000)
}
export const dueText = (n: number) => (n < 0 ? `quá hạn ${-n} ngày` : n === 0 ? 'hạn hôm nay' : n === 1 ? 'hạn ngày mai' : `còn ${n} ngày`)

// ---------- Gộp bản từ hai máy ----------

const eq = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const pick = <T>(base: T, mine: T, theirs: T): T => (eq(mine, base) ? theirs : mine)

/** Hai máy cùng sửa một đoạn chữ: giữ cả hai, không bỏ chữ nào. */
export function mergeText(base = '', mine = '', theirs = ''): string {
  if (mine === theirs || theirs === base) return mine
  if (mine === base) return theirs
  if (mine.includes(theirs)) return mine
  if (theirs.includes(mine)) return theirs
  return `${mine}\n\n[Bản viết ở máy khác, bạn chọn lại rồi xóa dòng này]\n${theirs}`
}

function mergeList<T extends { id: string }>(base: T[], mine: T[], theirs: T[], one: (b: T | undefined, m: T, t: T) => T): T[] {
  const B = new Map(base.map((x) => [x.id, x]))
  const M = new Map(mine.map((x) => [x.id, x]))
  const T = new Map(theirs.map((x) => [x.id, x]))
  const order = (xs: T[]) => xs.map((x) => x.id).filter((id) => B.has(id)).join()
  const [lead, rest] = order(mine) !== base.map((x) => x.id).join() ? [mine, theirs] : [theirs, mine]
  const ids = lead.map((x) => x.id)
  // Mục chỉ có ở bản kia: chèn ngay sau mục đứng trước nó.
  rest.forEach((x, i) => {
    if (ids.includes(x.id)) return
    const at = i ? ids.indexOf(rest[i - 1].id) : -1
    ids.splice(at + 1, 0, x.id)
  })
  return ids.flatMap((id) => {
    const [b, m, t] = [B.get(id), M.get(id), T.get(id)]
    if (m && t) return [one(b, m, t)]
    const only = (m ?? t)!
    // Có trong bản gốc mà mất ở một bên là bên đó đã xóa; bên kia có sửa thêm thì giữ lại.
    return !b || !eq(b, only) ? [only] : []
  })
}
function mergeMap<T>(base: Record<string, T>, mine: Record<string, T>, theirs: Record<string, T>): Record<string, T> {
  const out: Record<string, T> = {}
  for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) {
    const v = pick(base[k], mine[k], theirs[k])
    if (v !== undefined) out[k] = v
  }
  return out
}

export function mergeDesk(base: Desk | null, mine: Desk, theirs: Desk): Desk {
  const b = base ?? emptyDesk(mine.id, theirs.name)
  const out = { ...theirs } as Desk
  for (const k of ['name', 'status', 'venue', 'deadline', 'limit', 'keywords', 'heads'] as const) (out as Record<string, unknown>)[k] = pick<unknown>(b[k], mine[k], theirs[k])
  const abs = mergeText(b.abstract, mine.abstract, theirs.abstract)
  if (abs) out.abstract = abs
  else delete out.abstract
  out.sections = mergeList(b.sections, mine.sections, theirs.sections, (o, m, t) => {
    const s = { ...t } as Section
    for (const k of ['title', 'level', 'target', 'quotes'] as const) (s as Record<string, unknown>)[k] = pick<unknown>(o?.[k], m[k], t[k])
    s.text = mergeText(o?.text, m.text, t.text)
    const note = mergeText(o?.note, m.note, t.note)
    if (note) s.note = note
    else delete s.note
    return s
  })
  out.tasks = mergeList(b.tasks, mine.tasks, theirs.tasks, (o, m, t) => pick(o as DeskTask, m, t))
  out.books = mergeMap(b.books, mine.books, theirs.books)
  // Hai máy cùng đặt một mã cho hai cuốn khác nhau thì mã của bản này đổi tên, chữ trong bài đổi theo.
  out.keys = { ...theirs.keys }
  for (const [k, id] of Object.entries(mine.keys)) {
    if (!out.keys[k] || out.keys[k] === id) {
      out.keys[k] = id
      continue
    }
    let n = `${k}x`
    while (out.keys[n] && out.keys[n] !== id) n += 'x'
    out.keys[n] = id
    const re = new RegExp(`@${k}(?![a-z0-9])`, 'g')
    out.sections = out.sections.map((s) => (theirs.sections.find((t) => t.id === s.id)?.text === s.text ? s : { ...s, text: s.text.replace(re, `@${n}`) }))
  }
  out.updatedAt = mine.updatedAt > theirs.updatedAt ? mine.updatedAt : theirs.updatedAt
  return out
}
export const sameDesk = (a: Desk | null, b: Desk | null) => {
  if (!a || !b) return a === b
  const strip = ({ updatedAt: _, ...d }: Desk) => JSON.stringify(Object.entries(d).filter(([, v]) => v !== undefined).sort(([x], [y]) => (x < y ? -1 : 1)))
  return strip(a) === strip(b)
}
