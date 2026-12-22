/** Một số trang PDF giãn chữ nên bóc ra thành "c h ú n g t ô i" hay "Hi ện na y". Ghép lại dựa vào chính vốn từ của cuốn sách. */

const LONE = /^[bcdđghklmnpqrstvx]$/
const bare = (s: string) => s.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '').toLowerCase()

const isSpaced = (words: string[]) => {
  const lone = words.filter((w) => LONE.test(w)).length
  return lone >= 3 || (lone >= 1 && lone >= words.length * 0.12)
}

export function respace(text: string): string {
  // Tách theo từng ký tự xuống dòng, ngắt trang để ráp lại đúng nguyên vị trí.
  const parts = text.split(/([\n\f])/)
  const spaced = parts.map((l) => l.length > 1 && isSpaced(l.split(' ')))
  const count = new Map<string, number>()
  let total = 0
  parts.forEach((l, i) => {
    if (spaced[i] || l.length < 2) return
    const words = l.split(' ')
    if (words.some((w) => LONE.test(w))) return
    for (const w of words) {
      const b = bare(w)
      if (!b) continue
      count.set(b, (count.get(b) ?? 0) + 1)
      total++
    }
  })
  if (total < 2000) return text

  const cost = (raw: string, pieces: number): number => {
    const b = bare(raw)
    if (!b) return pieces === 1 ? 4 : Infinity
    // Dấu câu nằm giữa thì không phải một chữ.
    if (pieces > 1 && /\p{L}[^\p{L}-]+\p{L}/u.test(raw)) return Infinity
    const c = LONE.test(b) ? 0 : (count.get(b) ?? 0)
    if (c >= 2) return Math.log(total / c)
    return pieces === 1 ? 16 + b.length : Infinity
  }

  const fix = (line: string): string => {
    const t = line.split(' ')
    const best = [0]
    const from = [0]
    for (let e = 1; e <= t.length; e++) {
      best[e] = Infinity
      let raw = ''
      for (let s = e - 1; s >= 0 && e - s <= 10; s--) {
        raw = t[s] + raw
        if (raw.length > 16 && e - s > 1) break
        const c = best[s] + cost(raw, e - s)
        if (c < best[e]) {
          best[e] = c
          from[e] = s
        }
      }
    }
    const out: string[] = []
    for (let e = t.length; e > 0; e = from[e]) out.unshift(t.slice(from[e], e).join(''))
    return out.join(' ')
  }
  // Dòng bình thường đôi khi cũng có một chữ bị tách đôi ("ngư ời", "chú ng"): nối lại nếu chữ ghép là từ hay gặp
  // còn ít nhất một nửa thì hiếm khi đứng riêng ("cho án" không bị nối vì cả hai đều là từ thường).
  const seen = (w: string) => count.get(w) ?? 0
  const joinPairs = (line: string): string => {
    const t = line.split(' ')
    for (let i = t.length - 2; i >= 0; i--) {
      if (!/\p{L}$/u.test(t[i]) || !/^\p{L}/u.test(t[i + 1])) continue
      // "là M. Ba-cu-nin": chữ hoa sau chữ thường là tên viết tắt.
      if (/\p{Ll}$/u.test(t[i]) && /^\p{Lu}/u.test(t[i + 1])) continue
      const [a, b] = [bare(t[i]), bare(t[i + 1])]
      const c = a.length + b.length <= 7 ? seen(a + b) : 0
      if (c >= 5 && Math.min(seen(a), seen(b)) <= c / 8) t.splice(i, 2, t[i] + t[i + 1])
    }
    return t.join(' ')
  }
  const few = spaced.filter(Boolean).length < 5
  return parts.map((l, i) => (l.length < 2 ? l : joinPairs(spaced[i] && !few ? fix(l) : l))).join('')
}
