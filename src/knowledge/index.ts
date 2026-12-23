import { CULTURE } from './culture'
import { HISTORY } from './history'
import { MARXISM } from './marxism'
import { NAM_BO } from './namBo'
import { PHILOSOPHY } from './philosophy'
import type { Knowledge, KnowledgeItem } from './types'

export const PAGES: Knowledge[] = [PHILOSOPHY, MARXISM, HISTORY, NAM_BO, CULTURE]
export const pageOf = (key: string) => PAGES.find((k) => k.key === key)

export type Ref = { page: Knowledge; item: KnowledgeItem }
/** Mục liên quan ở chuyên trang khác, tính cả hai chiều. */
export const seeAlso = (key: Knowledge['key'], id: string): Ref[] => {
  const me = `${key}/${id}`
  const out: Ref[] = []
  for (const page of PAGES)
    for (const item of page.items) {
      const ref = `${page.key}/${item.id}`
      const mine = pageOf(key)?.items.find((i) => i.id === id)
      if (ref !== me && (item.see?.includes(me) || mine?.see?.includes(ref))) out.push({ page, item })
    }
  return out
}
