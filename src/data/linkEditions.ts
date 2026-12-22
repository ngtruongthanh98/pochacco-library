import { otherEditions } from '../search/editions'
import type { Book } from '../types/book'
import { ulid } from './ulid'

/**
 * Nối hai cuốn là hai ấn bản của cùng tác phẩm, bằng cách cho chung một `workKey`.
 * Nếu mỗi cuốn đã thuộc một nhóm riêng thì gộp hai nhóm. Trả về các bản ghi cần lưu.
 */
export function linkEditions(a: Book, b: Book, all: Book[], now = new Date().toISOString()): { updated: Book[] } | { error: string } {
  const key = a.workKey?.trim() || b.workKey?.trim() || `tac-pham-${ulid().toLowerCase()}`
  // Các bản đang tự nhận ra nhau theo nhan đề cũng cần mang khóa, nếu không chúng sẽ rời nhóm.
  const members = new Map<string, Book>()
  for (const x of [a, b]) {
    members.set(x.id, x)
    for (const e of otherEditions(x, all)) members.set(e.id, e)
  }
  for (const x of all) if (x.workKey && [a.workKey, b.workKey].includes(x.workKey)) members.set(x.id, x)
  const updated = [...members.values()].filter((x) => x.workKey !== key).map((x) => ({ ...x, workKey: key, updatedAt: now }))
  const sim = new Map(updated.map((x) => [x.id, x]))
  const next = all.map((x) => sim.get(x.id) ?? x)
  const ok = otherEditions(sim.get(a.id) ?? a, next).some((x) => x.id === b.id)
  if (!ok) return { error: 'Hai cuốn này khác số tập nên không phải hai ấn bản của nhau. Để nối các tập của một bộ, dùng ô “Tùng thư” trong phần sửa thông tin.' }
  return { updated }
}

/** Tách một cuốn khỏi nhóm ấn bản đã nối tay. */
export const unlinkEdition = (book: Book, now = new Date().toISOString()): Book => {
  const { workKey: _, ...rest } = book
  return { ...rest, updatedAt: now }
}
