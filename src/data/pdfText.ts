import type { PDFDocumentProxy } from 'pdfjs-dist'
import { respace } from './respace'
import { fromTcvn3, isLegacyVi, repairLostU } from './vnLegacy'

/** Chữ của một tệp sách: `text` là các trang nối nhau bằng \f; `pages[i]` = [trang trong tệp PDF, số trang in (0 nếu không đọc được)]. */
export type BookText = { v: 1; pages: [pdf: number, printed: number][]; text: string; /** Bản số hóa sách giấy: số in trên từng trang (53, iv), rỗng nếu trang không số */ labels?: string[] }
export const PAGE_BREAK = '\f'

export type Piece = { str: string; x: number; y: number; w: number; h: number }

const clean = (s: string) => s.replace(/[ \t\u00a0]+/g, ' ').replace(/ ?\n ?/g, '\n').trim()

/** Ghép các mảnh chữ thành dòng theo vị trí: cùng độ cao là cùng dòng. */
export function toLines(pieces: Piece[]): string[] {
  const rows: { y: number; h: number; items: Piece[] }[] = []
  for (const p of pieces) {
    if (!p.str.trim()) continue
    const row = rows.slice(-6).find((r) => Math.abs(r.y - p.y) < Math.max(2, Math.min(r.h, p.h) * 0.45))
    if (row) row.items.push(p)
    else rows.push({ y: p.y, h: p.h, items: [p] })
  }
  rows.sort((a, b) => b.y - a.y)
  return rows
    .map((r) => {
      r.items.sort((a, b) => a.x - b.x)
      let out = ''
      let end: number | null = null
      for (const p of r.items) {
        // Khe hở đủ rộng giữa hai mảnh thì là dấu cách.
        if (end !== null && p.x - end > p.h * 0.12 && !/\s$/.test(out) && !/^\s/.test(p.str)) out += ' '
        out += p.str
        end = p.x + p.w
      }
      return clean(out)
    })
    .filter(Boolean)
}

/** Các số có thể là số trang trong một dòng: số đứng một mình, hoặc đứng đầu, đứng cuối dòng tiêu đề chạy. */
const numbersIn = (line: string | undefined): number[] => {
  if (!line || line.length > 110) return []
  const m = line.match(/^[-–—\s]*(\d{1,4})[-–—\s]*$/)
  if (m) return [Number(m[1])]
  return [line.match(/\D\s*(\d{1,4})$/), line.match(/^(\d{1,4})\s+\D/)].flatMap((x) => (x ? [Number(x[1])] : []))
}

type Raw = { pdf: number; lines: string[] }

/**
 * Tìm số trang in: mỗi trang có vài ứng viên ở dòng đầu, dòng cuối; chỉ nhận số nằm trong một mạch tăng đều
 * với các trang lân cận, nên năm ("1888") hay số đề mục không bị nhầm.
 */
export function numberPages(raw: Raw[]): { printed: number; lines: string[] }[] {
  const cands = raw.map(({ lines }) => {
    const at = [0, 1, lines.length - 1].filter((i, k, a) => i >= 0 && i < lines.length && a.indexOf(i) === k)
    const out = at.flatMap((i) => numbersIn(lines[i]).map((n) => ({ n, line: i, last: i })))
    // Số trang bị bẻ xuống dòng: "… 108" rồi "3" là 1083.
    const [, head] = lines[0]?.match(/(?:^|\s)(\d{1,3})$/) ?? []
    if (head && /^\d{1,2}$/.test(lines[1] ?? '')) out.push({ n: Number(head + lines[1]), line: 0, last: 1 })
    return out
  })
  const support = (i: number, n: number) => {
    let s = 0
    for (let d = -6; d <= 6; d++) if (d && cands[i + d]?.some((c) => c.n === n + d)) s++
    return s
  }
  const found = raw.map((_, i) => {
    const best = cands[i].map((c) => ({ ...c, s: support(i, c.n) })).sort((a, b) => b.s - a.s)[0]
    return best && best.s >= 3 ? best : null
  })
  return raw.map(({ lines }, i) => {
    const hit = found[i]
    let printed = hit?.n ?? 0
    if (!printed) {
      // Trang đầu chương thường không in số: suy ra từ hai trang hai bên nếu chúng khớp nhau.
      for (let d = 1; d <= 4 && !printed; d++) {
        const a = found[i - d]
        for (let e = 1; e <= 4 && !printed; e++) {
          const b = found[i + e]
          if (a && b && b.n - a.n === d + e) printed = a.n + d
        }
      }
    }
    // Bỏ dòng tiêu đề chạy để câu văn nối liền từ trang này sang trang sau.
    // Cả số chú thích nhỏ bị tách thành dòng riêng ("30", "1*") giữa câu.
    return { printed, lines: lines.filter((l, k) => !(hit && k >= hit.line && k <= hit.last) && !/^\d{1,3}[*)]*$/.test(l)) }
  })
}

export class NoTextError extends Error {}
const SCANNED = 'Tệp này là ảnh quét, chưa có lớp chữ để tìm.'

/** Tìm khe giữa hai trang sách trên một trang ngang; null nếu trang chỉ có một khối chữ. */
export function gutter(pieces: Piece[], width: number): number | null {
  if (pieces.length <= 8) return null
  const crossing = (mid: number) => pieces.filter((p) => p.x < mid - 8 && p.x + p.w > mid + 8 && p.str.trim().length > 3).length
  if (crossing(width / 2) <= pieces.length * 0.06) return width / 2
  // Trang có lề chú thích rộng thì khe lệch khỏi chính giữa.
  for (let d = 6; d <= width * 0.2; d += 6) {
    for (const mid of [width / 2 - d, width / 2 + d]) {
      const left = pieces.filter((p) => p.x + p.w / 2 < mid).length
      if (crossing(mid) <= pieces.length * 0.02 && Math.min(left, pieces.length - left) >= pieces.length * 0.2) return mid
    }
  }
  return null
}

/** Bóc chữ cả tệp PDF. Trang khổ ngang chứa hai trang sách thì tách trái, phải. */
export async function extractPdfText(doc: PDFDocumentProxy, onProgress?: (done: number, total: number) => void, stop?: () => boolean): Promise<BookText> {
  const total = doc.numPages
  // Xem thử vài trang rải đều: không trang nào có chữ thì là ảnh quét, khỏi tải cả tệp.
  if (total > 12) {
    let seen = 0
    for (const f of [0.2, 0.35, 0.5, 0.65, 0.8]) {
      const c = await (await doc.getPage(Math.max(1, Math.round(total * f)))).getTextContent()
      seen += c.items.reduce((a, it) => a + ('str' in it ? it.str.trim().length : 0), 0)
    }
    if (seen < 200) throw new NoTextError(SCANNED)
  }
  const raw: Raw[] = []
  let chars = 0
  for (let n = 1; n <= doc.numPages; n++) {
    if (stop?.()) throw new DOMException('Đã dừng', 'AbortError')
    const page = await doc.getPage(n)
    // Tính theo khung nhìn: trang quét xoay 90 độ vẫn đọc đúng chiều.
    const vp = page.getViewport({ scale: 1 })
    const { width, height } = vp
    const [a, b, c, d, e, f] = vp.transform as number[]
    const content = await page.getTextContent()
    const items = content.items.flatMap((it) => ('str' in it && it.str ? [{ str: it.str, x: a * it.transform[4] + c * it.transform[5] + e, y: -(b * it.transform[4] + d * it.transform[5] + f), w: it.width, h: Math.hypot(it.transform[2], it.transform[3]) || it.height || 10 }] : []))
    const legacy = isLegacyVi(items.map((p) => p.str).join(''))
    const pieces = items
    page.cleanup()
    const mid = width > height * 1.15 ? gutter(pieces, width) : null
    const sides = mid ? [pieces.filter((p) => p.x + p.w / 2 < mid), pieces.filter((p) => p.x + p.w / 2 >= mid)] : [pieces]
    for (const side of sides) {
      // Đổi mã sau khi ghép dòng, vì chữ "ư" hay bị PDF tách thành một mảnh riêng.
      const lines = toLines(side).map((l) => (legacy ? fromTcvn3(l) : l.normalize('NFC')))
      chars += lines.reduce((a, l) => a + l.length, 0)
      raw.push({ pdf: n, lines })
    }
    onProgress?.(n, doc.numPages)
  }
  if (chars < doc.numPages * 40) throw new NoTextError(SCANNED)
  const all = raw.map((r) => r.lines.join('\n')).join('\n')
  if ((all.match(/\p{L}\?\p{L}/gu)?.length ?? 0) > all.length / 500) throw new NoTextError('Lớp chữ của tệp này bị hỏng (mất dấu, mất chữ), không tìm được.')
  const numbered = numberPages(raw)
  return { v: 1, pages: numbered.map((p, i) => [raw[i].pdf, p.printed]), text: respace(repairLostU(numbered.map((p) => p.lines.join('\n')).join(PAGE_BREAK)).replace(/Ð/g, 'Đ').replace(/ð/g, 'đ')) }
}
