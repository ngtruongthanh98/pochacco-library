// Chuyển đổi giữa bản ghi sách và các ô của biểu mẫu Thêm/Sửa sách (không phụ thuộc giao diện, có kiểm thử).
import { printCopyIds, resizePrintCopies } from './printCopies'
import { parseVnd, todayIso } from './money'
import { namesToText, parseNames } from './names'
import { ulid } from './ulid'
import { isbn13Of, parseIsbn } from '../search/isbn'
import { foldVi } from '../search/normalizeVi'
import { nameToString, type Binding, type Book, type EbookHolding, type ItemType, type PrintHolding } from '../types/book'

/** Danh sách ngăn bằng dấu phẩy; có dấu chấm phẩy thì chỉ ngăn theo chấm phẩy, để giữ được mục có sẵn dấu phẩy. */
export const splitList = (text: string) =>
  text
    .split(text.includes(';') ? /[;\n]/ : /[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean)

/** Ngược lại với splitList: mục nào có dấu phẩy thì cả danh sách chuyển sang ngăn bằng dấu chấm phẩy. */
export const joinList = (items?: string[]) => {
  if (!items?.some((x) => x.includes(','))) return (items ?? []).join(', ')
  return items.length === 1 ? `${items[0]};` : items.join('; ')
}

export const toInt = (s: string) => /^\d+$/.test(s.trim()) && Number.isSafeInteger(Number(s)) ? Number(s) : undefined

/** Một bản giấy thêm (khác loại bìa hoặc để ở kệ khác). */
export type PrintDraft = { binding: string; location: string; copies: string; condition: string; copyIds?: string[] }
export const toDraft = (h: PrintHolding, copyIds: string[]): PrintDraft => ({ binding: h.binding ?? '', location: h.location ?? '', copies: String(h.copies ?? 1), condition: h.condition ?? '', copyIds })

export type Fields = Record<
  | 'type' | 'title' | 'subtitle' | 'originalTitle' | 'authors' | 'translators' | 'editors'
  | 'publisher' | 'partner' | 'place' | 'year' | 'edition' | 'pages' | 'sizeCm' | 'language'
  | 'isbn' | 'containerTitle' | 'volume' | 'issue' | 'pageRange' | 'genre'
  | 'subjects' | 'tags' | 'series' | 'seriesNo'
  | 'location' | 'copies' | 'condition' | 'binding' | 'status' | 'notes' | 'description'
  | 'loanTo' | 'loanDate' | 'loanDue'
  | 'buyDate' | 'buyFrom' | 'buyPrice' | 'coverPrice' | 'gift',
  string
>

export const EMPTY: Fields = {
  type: 'book', title: '', subtitle: '', originalTitle: '', authors: '', translators: '', editors: '',
  publisher: '', partner: '', place: '', year: '', edition: '', pages: '', sizeCm: '', language: 'vi',
  isbn: '', containerTitle: '', volume: '', issue: '', pageRange: '', genre: '',
  subjects: '', tags: '', series: '', seriesNo: '',
  location: '', copies: '1', condition: '', binding: '', status: 'owned', notes: '', description: '',
  loanTo: '', loanDate: '', loanDue: '',
  buyDate: '', buyFrom: '', buyPrice: '', coverPrice: '', gift: '',
}

export type Built = { book: Book } | { error: string }

const MANAGED = [
  'type', 'isbn13', 'isbn10', 'title', 'subtitle', 'originalTitle', 'authors', 'translators', 'editors',
  'publisher', 'partner', 'place', 'year', 'edition', 'pages', 'sizeCm', 'language',
  'containerTitle', 'volume', 'issue', 'pageRange', 'genre', 'categories', 'subjects', 'tags',
  'series', 'seriesNo', 'holdings', 'status', 'notes', 'description', 'acquired', 'coverPrice', 'loan',
] as const

/** Trường của bản ghi lấy từ những ô nào trong biểu mẫu (không kể ô trùng tên). */
const SOURCES: Partial<Record<(typeof MANAGED)[number], (keyof Fields)[]>> = {
  isbn13: ['isbn'], isbn10: ['isbn'],
  acquired: ['buyDate', 'buyFrom', 'buyPrice', 'gift', 'status'],
  loan: ['loanTo', 'loanDate', 'loanDue', 'status'],
}

export const toFields = (b: Book): Fields => {
  const p = b.holdings.find((h) => h.kind === 'print')
  const s = (v: unknown) => (v === undefined || v === null ? '' : String(v))
  return {
    ...EMPTY,
    type: b.type, title: b.title, subtitle: s(b.subtitle), originalTitle: s(b.originalTitle),
    authors: namesToText(b.authors), translators: namesToText(b.translators), editors: namesToText(b.editors),
    publisher: s(b.publisher), partner: s(b.partner), place: s(b.place), year: s(b.year),
    edition: s(b.edition), pages: s(b.pages), sizeCm: s(b.sizeCm), language: b.language ?? '',
    isbn: s(b.isbn13 ?? b.isbn10), containerTitle: s(b.containerTitle), volume: s(b.volume),
    issue: s(b.issue), pageRange: s(b.pageRange), genre: s(b.genre),
    subjects: joinList(b.subjects), tags: joinList(b.tags),
    series: s(b.series), seriesNo: s(b.seriesNo),
    location: p?.kind === 'print' ? s(p.location) : '',
    copies: p?.kind === 'print' ? s(p.copies ?? 1) : '1',
    condition: p?.kind === 'print' ? s(p.condition) : '',
    binding: p?.kind === 'print' ? s(p.binding) : '',
    status: b.status, notes: s(b.notes), description: s(b.description),
    loanTo: s(b.loan?.to), loanDate: s(b.loan?.date), loanDue: s(b.loan?.due),
    buyDate: s(b.acquired?.date), buyFrom: s(b.acquired?.from),
    buyPrice: b.acquired?.price !== undefined ? b.acquired.price.toLocaleString('vi-VN') : '',
    coverPrice: b.coverPrice !== undefined ? b.coverPrice.toLocaleString('vi-VN') : '',
    gift: b.acquired?.gift ? '1' : '',
  }
}

export const build = (
  f: Fields,
  categories: string[],
  original: Book | undefined,
  ebooks: EbookHolding[],
  hasPrint: boolean,
  extraPrints: PrintDraft[] = [],
): Built => {
  if (!hasPrint && !ebooks.length && f.status !== 'wishlist')
    return { error: 'Sách cần có bản giấy hoặc ít nhất một bản điện tử.' }
  const title = f.title.trim()
  if (!title) return { error: 'Cần nhập nhan đề.' }
  const year = f.year.trim() ? toInt(f.year) : undefined
  if (f.year.trim() && (year === undefined || year > new Date().getFullYear() + 1))
    return { error: 'Năm xuất bản không hợp lệ.' }
  for (const [k, label] of [['pages', 'Số trang'], ['edition', 'Lần in'], ['copies', 'Số bản']] as const)
    if (f[k].trim() && !toInt(f[k])) return { error: `${label} phải là số nguyên dương.` }
  for (const x of extraPrints) if (x.copies.trim() && !toInt(x.copies)) return { error: 'Số bản của bản giấy khác phải là số nguyên dương.' }

  const loanTo = f.loanTo.trim()
  if (f.status === 'lent' && f.loanDue && f.loanDate && f.loanDue < f.loanDate) return { error: 'Ngày hẹn trả không thể trước ngày cho mượn.' }

  const buyPrice = parseVnd(f.buyPrice)
  const coverPrice = parseVnd(f.coverPrice)
  if (buyPrice === null) return { error: 'Giá mua không đọc được. Ví dụ: 85000, 85.000 hoặc 85k.' }
  if (coverPrice === null) return { error: 'Giá bìa không đọc được. Ví dụ: 120000, 120.000 hoặc 120k.' }
  const gift = f.gift === '1'
  const bought = f.status !== 'wishlist' && (buyPrice !== undefined || gift || f.buyFrom.trim() || f.buyDate)
  const acquired = bought
    ? {
        // Ghi giá mà chưa ghi ngày thì tính là mua hôm nay.
        date: f.buyDate || todayIso(),
        from: f.buyFrom.trim() || undefined,
        price: gift ? undefined : buyPrice,
        gift: gift || undefined,
      }
    : undefined

  let isbn13: string | undefined
  let isbn10: string | undefined
  // Ô nào không bị sửa thì giữ nguyên giá trị cũ, kể cả giá trị cũ không qua được bước kiểm tra (ISBN in sai trên sách...).
  const before = original && toFields(original)
  const untouched = (...keys: (keyof Fields)[]) => !!before && keys.every((k) => f[k] === before[k])
  if (f.isbn.trim() && !untouched('isbn')) {
    const r = parseIsbn(f.isbn)
    if (!r.ok) return { error: r.message }
    isbn13 = r.isbn13
    isbn10 = r.isbn10
  }

  const now = new Date().toISOString()
  function opt(v: string): string | undefined
  function opt<T>(v: T[]): T[] | undefined
  function opt(v: string | unknown[]) {
    return v.length === 0 ? undefined : v
  }
  const id = original?.id ?? ulid()
  const firstPrint = original?.holdings.find((h): h is PrintHolding => h.kind === 'print')
  const primaryIds = firstPrint ? printCopyIds(id, firstPrint, 0) : []
  const book: Book = {
    id,
    type: f.type as ItemType,
    isbn13,
    isbn10,
    title,
    subtitle: opt(f.subtitle.trim()),
    originalTitle: opt(f.originalTitle.trim()),
    authors: opt(parseNames(f.authors)),
    translators: opt(parseNames(f.translators)),
    editors: opt(parseNames(f.editors)),
    publisher: opt(f.publisher.trim()),
    partner: opt(f.partner.trim()),
    place: opt(f.place.trim()),
    year,
    edition: toInt(f.edition),
    pages: toInt(f.pages),
    sizeCm: opt(f.sizeCm.trim()),
    language: opt(f.language),
    containerTitle: opt(f.containerTitle.trim()),
    volume: opt(f.volume.trim()),
    issue: opt(f.issue.trim()),
    pageRange: opt(f.pageRange.trim()),
    genre: opt(f.genre.trim()),
    categories: opt(categories),
    subjects: opt(splitList(f.subjects)),
    tags: opt(splitList(f.tags)),
    series: opt(f.series.trim()),
    seriesNo: f.seriesNo.trim() && !isNaN(Number(f.seriesNo)) ? Number(f.seriesNo) : undefined,
    holdings: [
      ...(f.status === 'wishlist' || !hasPrint
        ? []
        : [
            {
              kind: 'print' as const,
              location: opt(f.location.trim()),
              copies: toInt(f.copies) ?? 1,
              copyIds: resizePrintCopies(id, primaryIds, toInt(f.copies) ?? 1),
              condition: opt(f.condition.trim()),
              binding: (f.binding || undefined) as Binding | undefined,
            },
            ...extraPrints.map((x) => ({
              kind: 'print' as const,
              location: opt(x.location.trim()),
              copies: toInt(x.copies) ?? 1,
              copyIds: resizePrintCopies(id, x.copyIds ?? [], toInt(x.copies) ?? 1),
              condition: opt(x.condition.trim()),
              binding: (x.binding || undefined) as Binding | undefined,
            })),
          ]),
      ...ebooks,
    ],
    status: f.status as Book['status'],
    // Trả sách rồi (trạng thái không còn là đang cho mượn) thì bỏ thông tin mượn.
    loan: f.status === 'lent' && loanTo ? { to: loanTo, date: f.loanDate || todayIso(), due: f.loanDue || undefined } : undefined,
    acquired,
    coverPrice,
    notes: opt(f.notes.trim()),
    description: opt(f.description.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()),
    source: 'manual',
    createdAt: now,
    updatedAt: now,
  }
  if (original) {
    // Giữ nguyên những gì biểu mẫu không quản lý (sách điện tử, cho mượn, bìa, ngày tạo...).
    const kept: Record<string, unknown> = { ...original }
    for (const k of MANAGED) delete kept[k]
    const same: Record<string, unknown> = {}
    for (const k of MANAGED) {
      if (k === 'holdings' || k === 'categories') continue
      if (untouched(...(SOURCES[k] ?? [k as keyof Fields]))) same[k] = original[k]
    }
    // Bản giấy và bản điện tử do biểu mẫu quản lý; tệp nghe giữ nguyên.
    const merged = {
      ...kept,
      ...book,
      ...same,
      id: original.id,
      source: original.source,
      createdAt: original.createdAt,
      updatedAt: now,
      holdings: [...book.holdings.filter((h) => h.kind === 'print'), ...ebooks, ...original.holdings.filter((h) => h.kind === 'audio')],
    }
    return { book: JSON.parse(JSON.stringify(merged)) as Book }
  }
  // Bỏ các khóa undefined để bản ghi gọn và khớp schema.
  const clean = JSON.parse(JSON.stringify(book)) as Book
  return { book: clean }
}

export const findDuplicates = (book: Book, books: Book[]) => {
  const t = foldVi(book.title)
  const isbn = isbn13Of(book)
  const a = book.authors?.[0] ? foldVi(nameToString(book.authors[0])) : ''
  return books.filter(
    (b) =>
      (!!isbn && isbn13Of(b) === isbn) ||
      (foldVi(b.title) === t && (!a || !b.authors?.[0] || foldVi(nameToString(b.authors[0])) === a)),
  )
}

