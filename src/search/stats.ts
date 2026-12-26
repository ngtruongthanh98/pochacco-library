import { LANG_LABEL } from '../data/languages'
import { CATEGORY_GROUPS, categoryLabel } from '../data/categories'
import { nameToString, type Book } from '../types/book'
import { foldVi } from './normalizeVi'
import { printCount } from '../data/printCopies'
import { groupEditions } from './editions'
import { personKey } from './people'

export type Row = { key: string; label: string; count: number; pages?: number; extra?: string }

export { LANG_LABEL }
export const STATUS_LABEL: Record<Book['status'], string> = {
  owned: 'Đang có', lent: 'Đang cho mượn', wishlist: 'Muốn mua', lost: 'Thất lạc',
}

const copiesOf = (b: Book) =>
  b.holdings.reduce((s, h) => s + (h.kind === 'print' ? printCount(h) : 0), 0)

export function duplicatePrintBooks(books: Book[]) {
  const available = books.filter((book) =>
    book.type === 'book' && (book.status === 'owned' || book.status === 'lent') &&
    book.holdings.some((holding) => holding.kind === 'print'),
  )
  const groups = groupEditions(available).map((editions) => {
    const records = editions.map((book) => {
      const holdings = book.holdings.filter((holding) => holding.kind === 'print')
      const copies = holdings.reduce((sum, holding) => sum + printCount(holding), 0)
      return { book, copies, holdings }
    })
    records.sort((a, b) =>
      (a.book.status === 'lent' ? 1 : 0) - (b.book.status === 'lent' ? 1 : 0) ||
      b.copies - a.copies || (b.book.year ?? 0) - (a.book.year ?? 0) ||
      a.book.title.localeCompare(b.book.title, 'vi'),
    )
    const copies = records.reduce((sum, row) => sum + row.copies, 0)
    return { records, copies }
  })
  return groups.filter((group) => group.copies > 1)
    .sort((a, b) => b.copies - a.copies || a.records[0].book.title.localeCompare(b.records[0].book.title, 'vi'))
}

const hasPrint = (b: Book) => b.holdings.some((h) => h.kind === 'print')
const hasLocations = (b: Book) => b.holdings.every((h) => h.kind !== 'print' || !!h.location?.trim())

/** Đếm theo khóa; mỗi sách có thể rơi vào nhiều khóa (ví dụ nhiều tác giả). */
const tally = (books: Book[], keys: (b: Book) => { key: string; label: string }[]): Row[] => {
  const m = new Map<string, Row>()
  for (const b of books) {
    const seen = new Set<string>()
    for (const k of keys(b)) {
      if (seen.has(k.key)) continue
      seen.add(k.key)
      const r = m.get(k.key) ?? { key: k.key, label: k.label, count: 0, pages: 0 }
      r.count++
      r.pages! += b.pages ?? 0
      m.set(k.key, r)
    }
  }
  return [...m.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'vi'))
}

const median = (xs: number[]) => {
  if (!xs.length) return undefined
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2)
}

export const PAGE_BINS = [
  { label: 'Dưới 100', min: 0, max: 99 },
  { label: '100–199', min: 100, max: 199 },
  { label: '200–299', min: 200, max: 299 },
  { label: '300–499', min: 300, max: 499 },
  { label: '500–799', min: 500, max: 799 },
  { label: '800–1199', min: 800, max: 1199 },
  { label: '1200 trở lên', min: 1200, max: Infinity },
]

const FIELDS: { key: string; label: string; has: (b: Book) => boolean }[] = [
  { key: 'categories', label: 'Danh mục', has: (b) => !!b.categories?.length },
  { key: 'authors', label: 'Tác giả', has: (b) => !!(b.authors?.length || b.editors?.length) },
  { key: 'publisher', label: 'Nhà xuất bản', has: (b) => !!b.publisher },
  { key: 'year', label: 'Năm xuất bản', has: (b) => !!b.year },
  { key: 'pages', label: 'Số trang', has: (b) => !!b.pages },
  { key: 'isbn', label: 'ISBN', has: (b) => !!(b.isbn13 || b.isbn10) },
  { key: 'cover', label: 'Ảnh bìa riêng', has: (b) => !!b.cover },
]

export const computeStats = (all: Book[]) => {
  // Sách "muốn mua" chưa nằm trên kệ: tính riêng, không gộp vào số liệu thư viện.
  const books = all.filter((b) => b.status !== 'wishlist')
  const wish = all.filter((b) => b.status === 'wishlist')
  const pagesKnown = books.filter((b) => b.pages)
  const years = books.map((b) => b.year).filter((y): y is number => !!y)

  const groups: Row[] = CATEGORY_GROUPS.map((g, i) => {
    const inG = books.filter((b) => b.categories?.some((c) => g.items.some((x) => x.id === c)))
    return { key: String(i), label: g.label, count: inG.length, pages: inG.reduce((s, b) => s + (b.pages ?? 0), 0) }
  })
  const noCat = books.filter((b) => !b.categories?.length).length

  const categories = tally(books, (b) => (b.categories ?? []).map((c) => ({ key: c, label: categoryLabel(c) })))
  const categoryGroup = (id: string) => CATEGORY_GROUPS.find((g) => g.items.some((x) => x.id === id))?.label ?? ''

  const decadeMap = new Map<number, Row>()
  for (const b of books) {
    if (!b.year) continue
    const d = b.year < 1900 ? 1890 : Math.floor(b.year / 10) * 10
    const r = decadeMap.get(d) ?? { key: String(d), label: d === 1890 ? 'Trước 1900' : `${d}`, count: 0, pages: 0 }
    r.count++
    r.pages! += b.pages ?? 0
    decadeMap.set(d, r)
  }
  const decadeKeys = [...decadeMap.keys()].sort((a, b) => a - b)
  // Điền thập niên trống ở giữa để trục thời gian không bị nén.
  const decades: Row[] = []
  if (decadeKeys.length) {
    const start = decadeKeys[0] === 1890 ? 1900 : decadeKeys[0]
    if (decadeMap.has(1890)) decades.push(decadeMap.get(1890)!)
    for (let d = start; d <= decadeKeys.at(-1)!; d += 10)
      decades.push(decadeMap.get(d) ?? { key: String(d), label: `${d}`, count: 0, pages: 0 })
  }

  const languages = tally(books, (b) => [{ key: b.language ?? '?', label: b.language ? (LANG_LABEL[b.language] ?? b.language) : 'Chưa ghi' }])
  const translated = books.filter((b) => b.translators?.length || b.originalTitle).length

  const person = (n: Parameters<typeof nameToString>[0]) => ({ key: personKey(nameToString(n)), label: nameToString(n) })
  const authors = tally(books, (b) => (b.authors ?? []).map(person))
  const translators = tally(books, (b) => (b.translators ?? []).map(person))
  const publishers = tally(books, (b) => (b.publisher ? [{ key: foldVi(b.publisher), label: b.publisher }] : []))
  const partners = tally(books, (b) => (b.partner ? [{ key: foldVi(b.partner), label: b.partner }] : []))
  const series = tally(books, (b) => (b.series ? [{ key: foldVi(b.series), label: b.series }] : []))

  const printBooks = books.filter(hasPrint)
  const shelfCopies = new Map<string, number>()
  for (const b of printBooks) {
    for (const h of b.holdings) {
      if (h.kind !== 'print') continue
      const key = h.location?.trim() ?? ''
      shelfCopies.set(key, (shelfCopies.get(key) ?? 0) + printCount(h))
    }
  }
  const shelves = tally(printBooks, (b) => b.holdings.flatMap((h) => {
    if (h.kind !== 'print') return []
    const key = h.location?.trim() ?? ''
    return [{ key, label: key || 'Chưa ghi kệ' }]
  })).map((r) => ({ ...r, extra: String(shelfCopies.get(r.key) ?? 0) }))
  const shelfCoverage = { count: printBooks.filter(hasLocations).length, total: printBooks.length }

  const pageBins: Row[] = PAGE_BINS.map((bin) => ({
    key: bin.label,
    label: bin.label,
    count: pagesKnown.filter((b) => b.pages! >= bin.min && b.pages! <= bin.max).length,
  }))
  const longest = [...pagesKnown].sort((a, b) => b.pages! - a.pages!).slice(0, 5)

  // Nhịp bổ sung: số sách thêm vào mỗi tháng, 12 tháng gần nhất.
  const now = new Date()
  const months: Row[] = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    return { key, label: d.getMonth() === 0 || i === 0 ? `${d.getMonth() + 1}/${String(d.getFullYear()).slice(2)}` : `${d.getMonth() + 1}`, count: 0 }
  })
  for (const b of all) {
    const m = months.find((x) => b.createdAt?.startsWith(x.key))
    if (m) m.count++
  }

  const status: Row[] = (['owned', 'lent', 'lost', 'wishlist'] as const).map((s) => ({
    key: s,
    label: STATUS_LABEL[s],
    count: all.filter((b) => b.status === s).length,
  }))

  const completeness = FIELDS.map((f) => ({
    key: f.key,
    label: f.label,
    count: books.filter(f.has).length,
  }))
  // ISBN và ảnh bìa không bắt buộc (sách cũ thường không có ISBN), nên không tính là thiếu.
  const missingScore = (b: Book) => [
    ...FIELDS.filter((f) => f.key !== 'cover' && f.key !== 'isbn' && !f.has(b)).map((f) => f.label),
    ...(hasPrint(b) && !hasLocations(b) ? ['Vị trí kệ'] : []),
  ]
  const needsWork = books
    .map((b) => ({ book: b, missing: missingScore(b) }))
    .filter((x) => x.missing.length)
    .sort((a, b) => b.missing.length - a.missing.length)

  const totals = {
    titles: books.length,
    copies: books.reduce((s, b) => s + copiesOf(b), 0),
    pages: pagesKnown.reduce((s, b) => s + b.pages!, 0),
    pagesKnown: pagesKnown.length,
    people: new Set([...authors, ...translators].map((r) => r.key)).size,
    publishers: publishers.length,
    ebooks: books.filter((b) => b.holdings.some((h) => h.kind === 'ebook')).length,
    wishlist: wish.length,
    lent: all.filter((b) => b.status === 'lent').length,
    medianPages: median(pagesKnown.map((b) => b.pages!)),
    medianYear: median(years),
    oldest: books.filter((b) => b.year).sort((a, b) => a.year! - b.year!)[0],
    newest: books.filter((b) => b.year).sort((a, b) => b.year! - a.year!)[0],
    translated,
    noCat,
    complete: books.length - needsWork.length,
  }

  // Nhận xét tự động: chỉ nói điều số liệu cho thấy rõ.
  const insights: string[] = []
  const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0)
  const topGroup = [...groups].sort((a, b) => b.count - a.count)[0]
  if (topGroup?.count)
    insights.push(`Nhóm nhiều sách nhất là ${topGroup.label}: ${topGroup.count} đầu sách, ${pct(topGroup.count, books.length)}% thư viện.`)
  if (categories[0]) insights.push(`Danh mục dày nhất là ${categories[0].label} (${categories[0].count} cuốn).`)
  if (noCat) insights.push(`${noCat} cuốn (${pct(noCat, books.length)}%) chưa gắn danh mục, nên chưa hiện trong các tab lọc và gợi ý.`)
  const topDecade = [...decades].sort((a, b) => b.count - a.count)[0]
  if (topDecade?.count) {
    const share = topDecade.count / years.length
    const lead = share > 0.5 ? 'Hơn một nửa số sách' : 'Nhiều sách nhất'
    const when = topDecade.key === '1890' ? 'trước năm 1900' : `thập niên ${topDecade.label}`
    insights.push(`${lead} in vào ${when} (${topDecade.count}/${years.length} cuốn có ghi năm); năm xuất bản trung vị là ${totals.medianYear}.`)
  }
  if (books.length) insights.push(`${translated} cuốn (${pct(translated, books.length)}%) là sách dịch.`)
  if (authors[0]?.count > 1) insights.push(`Tác giả có nhiều sách nhất: ${authors[0].label} (${authors[0].count} cuốn).`)
  if (translators[0]?.count > 1) insights.push(`Dịch giả xuất hiện nhiều nhất: ${translators[0].label} (${translators[0].count} cuốn).`)
  if (publishers[0]?.count > 1) insights.push(`Nhà xuất bản nhiều sách nhất: ${publishers[0].label} (${publishers[0].count} cuốn).`)
  if (totals.pages)
    insights.push(
      `Tổng cộng khoảng ${totals.pages.toLocaleString('vi-VN')} trang (tính trên ${totals.pagesKnown} cuốn có ghi số trang); đọc 30 trang mỗi ngày thì mất khoảng ${(Math.round((totals.pages / 30 / 365) * 10) / 10).toLocaleString('vi-VN')} năm.`,
    )
  if (needsWork.length) insights.push(`${needsWork.length} cuốn còn thiếu thông tin; xem mục Chất lượng dữ liệu để bổ sung dần.`)

  // Tăng trưởng thư viện: số đầu sách cộng dồn theo ngày nhập (không tính sách muốn mua).
  const dayCount = new Map<string, number>()
  for (const b of books) {
    const d = b.createdAt?.slice(0, 10)
    if (d) dayCount.set(d, (dayCount.get(d) ?? 0) + 1)
  }
  let run = books.filter((b) => !b.createdAt).length
  const growth = [...dayCount.keys()].sort().map((d) => ({ date: d, count: (run += dayCount.get(d)!), added: dayCount.get(d)! }))

  // Hình thức: loại bìa của bản giấy, sách chỉ có bản điện tử.
  const bindingOf = (b: Book) => {
    const p = b.holdings.find((h) => h.kind === 'print')
    if (!p || p.kind !== 'print') return b.holdings.some((h) => h.kind === 'ebook') ? 'ebook-only' : 'no-format'
    return p.binding ?? 'unknown'
  }
  const FORMAT_LABEL: Record<string, string> = {
    paperback: 'Bìa mềm', hardcover: 'Bìa cứng', jacket: 'Bìa cứng có áo', special: 'Bản đặc biệt',
    unknown: 'Bản giấy, chưa ghi bìa', 'ebook-only': 'Chỉ có bản điện tử', 'no-format': 'Chưa có bản giấy/ebook',
  }
  const formats: Row[] = Object.keys(FORMAT_LABEL)
    .map((k) => ({ key: k, label: FORMAT_LABEL[k], count: books.filter((b) => bindingOf(b) === k).length }))
    .filter((r) => r.count)

  // Hồ sơ nhà xuất bản: số cuốn, số trang, khoảng năm in, nhóm chính, tỷ lệ sách dịch.
  const groupOfBook = (b: Book) =>
    CATEGORY_GROUPS.filter((g) => b.categories?.some((c) => g.items.some((x) => x.id === c))).map((g) => g.label)
  const pubProfiles = publishers.map((r) => {
    const bs = books.filter((b) => b.publisher && foldVi(b.publisher) === r.key)
    const ys = bs.map((b) => b.year).filter((y): y is number => !!y)
    const gc = new Map<string, number>()
    for (const b of bs) for (const g of groupOfBook(b)) gc.set(g, (gc.get(g) ?? 0) + 1)
    const mainGroup = [...gc.entries()].sort((a, b) => b[1] - a[1])[0]
    return {
      key: r.key, label: r.label, count: r.count, pages: r.pages ?? 0,
      minYear: ys.length ? Math.min(...ys) : undefined, maxYear: ys.length ? Math.max(...ys) : undefined,
      mainGroup: mainGroup?.[0], mainShare: mainGroup ? mainGroup[1] / r.count : 0,
      translated: bs.filter((b) => b.translators?.length || b.originalTitle).length,
    }
  })

  // Độ đầy đủ theo nhóm: mỗi ô là tỷ lệ % sách của nhóm đã có trường đó.
  const fieldsShown = FIELDS.filter((f) => f.key !== 'cover')
  const completenessByGroup = {
    cols: fieldsShown.map((f) => f.label),
    rows: CATEGORY_GROUPS.map((g, i) => {
      const bs = books.filter((b) => b.categories?.some((c) => g.items.some((x) => x.id === c)))
      return { key: String(i), label: g.label, n: bs.length, cells: fieldsShown.map((f) => (bs.length ? bs.filter(f.has).length / bs.length : 0)) }
    }).filter((r) => r.n),
  }

  // Cây thể loại cho biểu đồ ô vuông: nhóm, rồi danh mục trong nhóm.
  const catTree = CATEGORY_GROUPS.map((g, i) => ({
    key: String(i),
    label: g.label,
    count: groups[i].count,
    children: g.items
      .map((it) => ({ key: it.id, label: it.label, count: books.filter((b) => b.categories?.includes(it.id)).length }))
      .filter((c) => c.count)
      .sort((a, b) => b.count - a.count),
  })).filter((g) => g.children.length)

  return {
    growth, formats, pubProfiles, completenessByGroup, catTree,
    totals, groups, noCat, categories, categoryGroup, decades, languages, authors, translators, publishers,
    partners, series, shelves, shelfCoverage, pageBins, longest, months, status, completeness, needsWork, insights,
  }
}

export type Stats = ReturnType<typeof computeStats>
