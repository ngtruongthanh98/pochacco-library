import type { CountryName } from '../knowledge/countryNames'
import { foldVi } from './normalizeVi'

export const searchNames = (list: CountryName[], q: string, regions?: string[]) => {
  const f = foldVi(q.trim())
  return list.filter((c) => (!regions || regions.includes(c.region)) && (!f || foldVi([c.name, c.mean, c.note, c.map].filter(Boolean).join(' ')).includes(f)))
}
/** Nghĩa đã để lộ tên nước thì không dùng làm câu hỏi. */
export const guessable = (c: CountryName) => {
  const mean = foldVi(c.mean)
  return c.sure && !/^theo /.test(mean) && !foldVi(c.name).split(/[^a-z]+/).some((w) => w.length > 2 && !['quan', 'dao', 'cong', 'hoa'].includes(w) && mean.includes(w.slice(0, 4)))
}
export const nameQuestion = (list: CountryName[], rand: () => number = Math.random) => {
  const ok = list.filter(guessable)
  if (list.length < 4 || !ok.length) return null
  const answer = ok[Math.floor(rand() * ok.length)]
  const others = list.filter((c) => c.name !== answer.name && c.mean !== answer.mean).map((c) => ({ c, r: rand() })).sort((a, b) => a.r - b.r).slice(0, 3).map((x) => x.c)
  return { answer, options: [answer, ...others].map((c) => ({ n: c.name, r: rand() })).sort((a, b) => a.r - b.r).map((x) => x.n) }
}
