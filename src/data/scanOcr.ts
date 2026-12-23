// Máy đọc nháp chữ trên ảnh trang sách, chạy ngay trong trình duyệt (Tesseract, dữ liệu tiếng Việt).
import type { Worker } from 'tesseract.js'
import { foldVi } from '../search/normalizeVi'
import { labelPlace } from './scan'

export type OcrLine = { text: string; confidence: number; x0: number; y0: number; x1: number; y1: number; words: { text: string; confidence: number; x0: number; x1: number }[] }
export type OcrPage = { text: string; label?: string; head?: string; /** Khung cột chữ chính, để tìm số trang bên dưới */ area?: { left: number; right: number; bottom: number } }

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[xs.length >> 1] ?? 0
const wordsOf = (s: string) => foldVi(s).match(/[a-z0-9]+/g) ?? []

/**
 * Lọc kết quả máy đọc: chỉ giữ cột chữ chính (ảnh chụp thường lẫn chữ của trang bên), tách số trang và dòng đầu trang,
 * nối các dòng thành đoạn.
 */
export function cleanOcr(lines: OcrLine[], width: number, height: number, bookTitle = ''): OcrPage {
  const good = lines.filter((l) => l.confidence >= 55 && l.words.length >= 5)
  if (!good.length) return { text: lines.filter((l) => l.confidence >= 60 && /\p{L}{2}/u.test(l.text)).map((l) => l.text.trim()).join('\n') }
  const wide = median(good.map((l) => l.x1 - l.x0))
  const body = good.filter((l) => l.x1 - l.x0 > wide * 0.7)
  const left = median(body.map((l) => l.x0))
  const right = median(body.map((l) => l.x1))
  const slack = (right - left) * 0.12
  const kept: OcrLine[] = []
  let label: string | undefined
  for (const l of [...lines].sort((a, b) => a.y0 - b.y0)) {
    // Bỏ từng từ nằm ngoài cột chính hoặc máy đọc rất không chắc.
    const words = l.words.filter((w) => w.x0 > left - slack && w.x1 < right + slack && w.confidence >= 25)
    const text = words.map((w) => w.text).join(' ').trim()
    if (!text) continue
    const mid = (words[0].x0 + words.at(-1)!.x1) / 2
    const number = text.replace(/[^\p{L}\p{N}]/gu, '')
    if (words.length === 1 && labelPlace(number) && (l.y0 > height * 0.75 || l.y1 < height * 0.2)) {
      // Số trang nằm giữa chân trang, hoặc ở góc đầu trang; số một chữ số hay chữ "i", "v" lẻ loi dễ là vết bẩn nên phải thật chắc.
      const middle = Math.abs(mid - (left + right) / 2) < width * 0.08
      if (/^\d{2,4}$/.test(number) ? words[0].confidence >= 60 : middle && words[0].confidence >= 90) {
        label = number.toLowerCase()
        continue
      }
    }
    if (l.confidence < 45 || !/\p{L}/u.test(text)) continue
    if (words.length < 3 && l.confidence < 70) continue
    kept.push({ ...l, words, text, x0: words[0].x0, x1: words.at(-1)!.x1 })
  }
  // Dòng đầu trang thường nhắc lại tên sách.
  let head: string | undefined
  const name = new Set(wordsOf(bookTitle))
  if (kept[0] && kept.length > 2 && name.size > 1) {
    const w = wordsOf(kept[0].text)
    if (w.length <= name.size + 6 && w.filter((x) => name.has(x)).length >= Math.min(3, name.size) && w.filter((x) => name.has(x)).length / w.length >= 0.5) head = kept.shift()!.text
  }
  const step = median(kept.slice(1).map((l, i) => l.y0 - kept[i].y0))
  let text = ''
  kept.forEach((l, i) => {
    const prev = kept[i - 1]
    const next = kept[i + 1]
    // Thụt đầu dòng so với hai dòng kề (trang chụp nghiêng nên không so với lề chung), hoặc cách xa dòng trên.
    const beside = prev && next ? (prev.x0 + next.x0) / 2 : (prev ?? next ?? l).x0
    const opens = !!prev && (l.x0 - beside > (right - left) * 0.045 || l.y0 - prev.y0 > step * 1.6 || prev.x1 < right - (right - left) * 0.25)
    text += i === 0 ? l.text : opens ? `\n\n${l.text}` : /\p{L}-$/u.test(text) ? l.text : ` ${l.text}`
  })
  const area = kept.length ? { left, right, bottom: Math.max(...kept.map((l) => l.y1)) } : undefined
  // Dấu và chữ gộp thành một ký tự, để hiện và tìm được như chữ gõ thường.
  return { text: text.normalize('NFC').replace(/ +([,.;:!?])/g, '$1'), ...(area ? { area } : {}), ...(label ? { label } : {}), ...(head ? { head } : {}) }
}

let worker: Promise<Worker> | null = null
const start = () =>
  (worker ??= (async () => {
    const { createWorker } = await import('tesseract.js')
    const base = new URL(`${import.meta.env.BASE_URL}ocr/`, location.href).href
    const w = await createWorker('vie', 1, { workerPath: `${base}worker.min.js`, corePath: base.slice(0, -1), langPath: base.slice(0, -1), workerBlobURL: false })
    // Tự chia vùng: ảnh chụp thường có mép trang bên và mặt bàn quanh trang sách.
    await w.setParameters({ tessedit_pageseg_mode: '3' as never, user_defined_dpi: '300' })
    return w
  })())

/** Số trang in lẻ loi ở chân trang hay bị bỏ sót khi đọc cả trang: đọc riêng dải giữa ngay dưới cột chữ, chỉ nhận chữ số. */
async function pageNumber(w: Worker, page: HTMLCanvasElement, area: NonNullable<OcrPage['area']>): Promise<string | undefined> {
  const wide = area.right - area.left
  const x = Math.max(0, Math.round(area.left + wide * 0.25))
  const y = Math.round(area.bottom)
  const strip = document.createElement('canvas')
  strip.width = Math.min(page.width - x, Math.round(wide * 0.5))
  strip.height = Math.min(page.height - y, Math.round(page.height * 0.13))
  if (strip.width < 40 || strip.height < 40) return undefined
  strip.getContext('2d')!.drawImage(page, x, y, strip.width, strip.height, 0, 0, strip.width, strip.height)
  await w.setParameters({ tessedit_pageseg_mode: '11' as never, tessedit_char_whitelist: '0123456789', user_defined_dpi: '0' })
  try {
    const { data } = await w.recognize(strip, {}, { blocks: true, text: false })
    const words = (data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines.flatMap((l) => l.words)))
    const tall = (x: (typeof words)[number]) => x.bbox.y1 - x.bbox.y0
    // Đoán sai còn tệ hơn để trống: vết bẩn hay bị đọc thành "1", nên số một chữ số phải thật chắc, và chỉ nhận khi có đúng một ứng viên.
    const found = words
      .filter((n) => /^[1-9]\d{0,3}$/.test(n.text) && n.confidence >= (n.text.length > 1 ? 75 : 93) && tall(n) > page.height * 0.006 && tall(n) < page.height * 0.03)
      .map((n) => n.text)
    const long = found.filter((t) => t.length > 1)
    const pick = long.length ? long : found
    return pick.length === 1 ? pick[0] : undefined
  } finally {
    await w.setParameters({ tessedit_pageseg_mode: '3' as never, tessedit_char_whitelist: '', user_defined_dpi: '300' })
  }
}

export async function readPhoto(file: Blob, bookTitle: string): Promise<OcrPage> {
  const w = await start().catch((e: unknown) => {
    worker = null
    throw e instanceof Error ? e : new Error(String(e))
  })
  const bmp = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  const k = Math.min(1, 2600 / Math.max(bmp.width, bmp.height))
  canvas.width = Math.round(bmp.width * k)
  canvas.height = Math.round(bmp.height * k)
  const c = canvas.getContext('2d')!
  c.filter = 'grayscale(1)'
  c.drawImage(bmp, 0, 0, canvas.width, canvas.height)
  bmp.close()
  const { data } = await w.recognize(canvas, {}, { blocks: true, text: false })
  const lines = (data.blocks ?? [])
    .flatMap((b) => b.paragraphs.flatMap((p) => p.lines))
    .map((l) => ({ text: l.text, confidence: l.confidence, ...l.bbox, words: l.words.map((x) => ({ text: x.text, confidence: x.confidence, x0: x.bbox.x0, x1: x.bbox.x1 })) }))
  const r = cleanOcr(lines, canvas.width, canvas.height, bookTitle)
  if (!r.label && r.area) {
    const label = await pageNumber(w, canvas, r.area)
    if (label) r.label = label
  }
  return r
}

export const stopOcr = () => {
  void worker?.then((w) => w.terminate()).catch(() => undefined)
  worker = null
}
