import type { Name } from '../types/book'

const QUOTED = /^["“”](.+)["“”]$/

/**
 * Mỗi dòng một người. "Họ, Tên" (có dấu phẩy) cho tên nước ngoài; không dấu phẩy thì giữ nguyên thứ tự.
 * Tên cơ quan có sẵn dấu phẩy đặt trong ngoặc kép để giữ nguyên văn: "Bộ Văn hóa, Thể thao và Du lịch".
 */
export const parseNames = (text: string): Name[] =>
  text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const quoted = l.match(QUOTED)?.[1].trim()
      if (quoted) return { literal: quoted }
      const i = l.indexOf(',')
      if (i > 0) {
        const family = l.slice(0, i).trim()
        const given = l.slice(i + 1).trim()
        return given ? { family, given } : { family }
      }
      return { literal: l }
    })

export const namesToText = (ns?: Name[]) =>
  (ns ?? [])
    .map((n) => ('literal' in n ? (n.literal.includes(',') ? `"${n.literal}"` : n.literal) : n.given ? `${n.family}, ${n.given}` : `${n.family},`))
    .join('\n')
