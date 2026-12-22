import type { Book } from '../types/book'
import { bookFieldLabel } from './fieldLabels'

const eq = (a: unknown, b: unknown): boolean => {
  if (a === b) return true
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b || Array.isArray(a) !== Array.isArray(b)) return false
  const x = a as Record<string, unknown>
  const y = b as Record<string, unknown>
  const keys = new Set([...Object.keys(x), ...Object.keys(y)])
  return [...keys].every((k) => eq(x[k], y[k]))
}
export const sameBook = eq

export class MergeConflict extends Error {
  constructor(title: string, fields: string[]) {
    super(
      `Cuốn «${title}» vừa được sửa ở nơi khác, cùng ở: ${fields.map(bookFieldLabel).join(', ')}. Chưa lưu gì để khỏi ghi đè. Tải lại trang để xem bản mới rồi sửa lại.`,
    )
  }
}

/**
 * Gộp ba chiều: `base` là bản lúc mở trang, `mine` là bản vừa sửa, `theirs` là bản đang nằm trong repo.
 * Trường chỉ một bên sửa thì lấy bên đó; hai bên cùng sửa khác nhau thì báo xung đột, không tự chọn.
 */
export function mergeBook(base: Book, mine: Book, theirs: Book): Book {
  const b = base as unknown as Record<string, unknown>
  const m = mine as unknown as Record<string, unknown>
  const t = theirs as unknown as Record<string, unknown>
  const out: Record<string, unknown> = {}
  const clash: string[] = []
  for (const k of new Set([...Object.keys(t), ...Object.keys(m)])) {
    if (k === 'updatedAt') continue
    let v: unknown
    if (eq(m[k], b[k])) v = t[k]
    else if (eq(t[k], b[k]) || eq(t[k], m[k])) v = m[k]
    else {
      clash.push(k)
      continue
    }
    if (v !== undefined) out[k] = v
  }
  if (clash.length) throw new MergeConflict(theirs.title, clash)
  return { ...out, updatedAt: mine.updatedAt } as Book
}
