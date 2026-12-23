// Xếp các mục lên sơ đồ thời gian: mỗi dòng (lane) nhiều hàng, không để hai ô đè nhau.
import type { Knowledge, KnowledgeItem } from './types'

export const STEP = 150
const PAD = 16
const ROW = 40
export type Placed = { item: KnowledgeItem; x: number; y: number; w: number; /** Độ dài thật của khoảng thời gian */ span: number }
export type LaneBox = { id: string; name: string; tone: number; y: number; h: number }

/** Vị trí ngang của một năm. Khoảng giữa hai mốc luôn rộng bằng nhau. */
export const xOf = (ticks: number[], year: number) => {
  let i = ticks.findIndex((t) => year < t) - 1
  if (i < 0) i = year < ticks[0] ? 0 : ticks.length - 2
  const a = ticks[i]
  const b = ticks[i + 1]
  return PAD + (i + Math.min(1.35, Math.max(0, (year - a) / (b - a)))) * STEP
}

export function layout(k: Knowledge) {
  const lanes: LaneBox[] = []
  const placed: Placed[] = []
  let top = 40
  for (const l of k.lanes) {
    const ends: number[] = []
    const items = k.items.filter((i) => i.lane === l.id).sort((a, b) => a.from - b.from)
    for (const item of items) {
      const x = xOf(k.ticks, item.from)
      const span = Math.max(0, xOf(k.ticks, item.to ?? item.from) - x)
      const w = Math.round(item.name.length * 7.6 + 26)
      let r = ends.findIndex((e) => e + 10 <= x)
      if (r < 0) r = ends.push(0) - 1
      ends[r] = x + Math.max(w, span)
      placed.push({ item, x, w, span, y: top + 30 + r * ROW })
    }
    const h = 30 + Math.max(1, ends.length) * ROW + 6
    lanes.push({ ...l, y: top, h })
    top += h + 10
  }
  const width = Math.max(PAD * 2 + (k.ticks.length - 1) * STEP, ...placed.map((p) => p.x + Math.max(p.w, p.span) + PAD))
  return { lanes, placed, width, height: top }
}

export const yearText = (y: number) => (y < 0 ? `${-y} TCN` : `${y}`)
export const spanText = (i: Pick<KnowledgeItem, 'from' | 'to' | 'ca'>) => {
  const s = i.to === undefined ? yearText(i.from) : i.from < 0 && i.to < 0 ? `${-i.from}–${-i.to} TCN` : `${yearText(i.from)}–${yearText(i.to)}`
  return i.ca ? `khoảng ${s}` : s
}
