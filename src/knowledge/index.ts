import { AI_TECH } from './aiTech'
import { CULTURE } from './culture'
import { GEO_VN } from './geoVietnam'
import { GEO_WORLD } from './geoWorld'
import { HISTORY } from './history'
import { AESTHETICS } from './aesthetics'
import { ECONOMICS } from './economics'
import { EASTERN } from './eastern'
import { HCM_PARTY } from './hcmParty'
import { LABOR } from './labor'
import { LITERATURE } from './literature'
import { MARXISM } from './marxism'
import { NAM_BO } from './namBo'
import { PHILOSOPHY } from './philosophy'
import { POLITICS } from './politics'
import { METHODS } from './methods'
import { LANGUAGE } from './language'
import { RELIGION } from './religion'
import type { Knowledge, KnowledgeItem } from './types'

export const PAGES: Knowledge[] = [PHILOSOPHY, EASTERN, MARXISM, HCM_PARTY, ECONOMICS, LABOR, AESTHETICS, LITERATURE, LANGUAGE, AI_TECH, HISTORY, POLITICS, CULTURE, RELIGION, GEO_VN, NAM_BO, GEO_WORLD, METHODS]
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
