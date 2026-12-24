import { describe, expect, test } from 'vitest'
import { clampView, zoomAt } from '../components/PhotoView'
import { locateQuote, samePage } from '../data/quoteCheck'
import type { ScanPage } from '../data/scan'
import { bodyText, noteKey, pieces, splitNotes, stripMarks } from '../data/scanNotes'

const pg = (label: string, text: string, p: Partial<ScanPage> = {}): ScanPage => ({ id: label, img: `${label}.jpg`, kind: 'page', label, text, at: '1', ...p })

describe('tách chú thích cuối trang', () => {
  test('chú thích có số, có sao và đoạn bổ sung không số', () => {
    const s = splitNotes(pg('1', 'Lời văn¹⁾ và từ lạ ¹*.\n\nĐoạn hai.\n\n1) Xem sách A.\n\nBổ sung cho lần xuất bản thứ hai.\n\n1* - giải nghĩa'))
    expect([s.body.length, s.notes.length]).toEqual([2, 3])
    expect(s.notes.map(noteKey)).toEqual(['1)', null, '1*'])
  })
  test('phần tiếp của chú thích trang trước', () => {
    const text = 'Ở đây là lời văn, thì\n\ncủa sản phẩm do mình làm ra.\n\n8) Chú thích mới.'
    expect(splitNotes(pg('2', text, { note: 'Phần chú thích là phần tiếp của chú thích 7).' })).notes).toHaveLength(2)
    expect(splitNotes(pg('2', text)).notes).toHaveLength(1)
  })
  test('đánh số trong bài không phải chú thích', () => {
    expect(splitNotes(pg('3', 'Mở đầu.\n\n1) Hai cực của biểu hiện giá trị\n\nLời văn tiếp theo.')).notes).toEqual([])
    expect(splitNotes(pg('4', '193) Trang mở đầu bằng số.\n\nLời văn.')).notes).toEqual([])
  })
  test('vị trí ghi trong dữ liệu được ưu tiên', () => expect(splitNotes(pg('5', 'A.\n\nB.\n\nC.', { notesFrom: 1 }))).toEqual({ body: ['A.'], notes: ['B.', 'C.'] }))
  test('dấu gọi chú thích', () => {
    expect(pieces('duy nhất ⁷⁷ᵇ⁾. Hết').map((x) => x.mark ?? x.text)).toEqual(['duy nhất ', '77b)', '. Hết'])
    expect(stripMarks('duy nhất ⁷⁷ᵇ⁾. Học viện⁶², paribus ¹* với 5 m² đất')).toBe('duy nhất. Học viện, paribus với 5 m² đất')
  })
  test('câu vắt qua chú thích vẫn khớp đúng trang', () => {
    const t = bodyText([pg('10', 'Giá trị trở thành tư¹⁾\n\n1) Một chú thích rất dài xen giữa.'), pg('11', 'bản, không ngừng tăng lên.')])
    const r = locateQuote(t, 'Giá trị trở thành tư bản, không ngừng tăng lên.')
    expect(r.state).toBe('exact')
    expect(r.state !== 'none' && samePage({ page: '10-11' }, r)).toBe(true)
  })
})

describe('phóng ảnh trang', () => {
  const box = { w: 500, h: 700 }
  const base = { w: 500, h: 667 }
  test('chỗ bấm đứng yên khi phóng', () => {
    const v = zoomAt(clampView({ k: 1, x: 0, y: 0 }, box, base), 2.5, 250, 350, box, base)
    expect(v.k).toBe(2.5)
    expect((250 - v.x) / 2.5).toBeCloseTo(250)
    expect((350 - v.y) / 2.5).toBeCloseTo(350 - (700 - 667) / 2)
  })
  test('kéo không hở mép, thu hết thì nằm giữa', () => {
    expect(clampView({ k: 2, x: 999, y: -9999 }, box, base)).toEqual({ k: 2, x: 0, y: 700 - 1334 })
    expect(clampView({ k: 0.2, x: 50, y: 50 }, box, base)).toEqual({ k: 1, x: 0, y: 16.5 })
  })
})
