import { describe, expect, test } from 'vitest'
import { fillLabels } from '../components/ScanAdd'
import { findGaps, gapText, inOrder, labelPlace, mergePages, nextLabel, repeated, romanToInt, scanText, toRoman, type ScanPage } from '../data/scan'
import { cleanOcr, type OcrLine } from '../data/scanOcr'
import { compileQuery, hitPage, searchText } from '../search/textSearch'
import { formatRoute, parseRoute } from '../router'

const pg = (id: string, p: Partial<ScanPage> = {}): ScanPage => ({ id, img: `${id}.jpg`, kind: 'page', at: '1', ...p })

describe('xếp trang', () => {
  const mixed = [
    pg('s93', { label: '93' }), pg('bs', { kind: 'back' }), pg('s53', { label: '53' }), pg('iv', { label: 'iv' }), pg('chua', {}), pg('xb', { kind: 'end', seq: 9 }),
    pg('i', { label: 'i' }), pg('anh', { after: '53' }), pg('ten', { kind: 'front', seq: 1 }), pg('bt', { kind: 'cover' }), pg('le', { kind: 'front', seq: 2 }), pg('bo', { label: '54', gone: true }),
  ]
  test('chụp lộn xộn vẫn về đúng chỗ', () => expect(inOrder(mixed).map((p) => p.id)).toEqual(['bt', 'ten', 'le', 'i', 'iv', 's53', 'anh', 's93', 'chua', 'xb', 'bs']))
  test('trang thiếu', () => {
    const g = findGaps(inOrder(mixed), 100)
    expect([...g.before].map(([id, x]) => [id, gapText(x)])).toEqual([['iv', 'thiếu ii–iii'], ['s53', 'thiếu 1–52'], ['s93', 'thiếu 54–92']])
    expect(gapText(g.tail!)).toBe('thiếu 94–100')
    expect(g.missing).toBe(2 + 52 + 39 + 7)
    expect(findGaps(inOrder(mixed)).tail).toBeNull()
  })
  test('chụp trùng một trang', () => expect([...repeated([pg('a', { label: 'IV' }), pg('b', { label: 'iv' }), pg('c', { label: '5' })])]).toEqual(['iv']))
  test('số La Mã', () => {
    for (let n = 1; n < 400; n++) expect(romanToInt(toRoman(n))).toBe(n)
    expect([labelPlace('iiii'), labelPlace('bìa'), labelPlace('')]).toEqual([null, null, null])
    expect([nextLabel('iv'), nextLabel('99'), nextLabel('1', -1)]).toEqual(['v', '100', ''])
  })
  test('điền số nối tiếp', () => {
    const x = (label = '', kind: ScanPage['kind'] = 'page') => ({ kind, label, after: '' })
    expect(fillLabels([x('', 'cover'), x(), x('10'), x(), x(), x('', 'back')]).map((i) => i.label)).toEqual(['', '9', '10', '11', '12', ''])
  })
  test('hai máy cùng sửa: lấy bản sửa sau của từng trang', () => {
    const m = mergePages([pg('a', { text: 'cũ', at: '2' }), pg('b', { at: '5', gone: true })], [pg('a', { text: 'mới', at: '3' }), pg('b', { at: '4' }), pg('c')])
    expect(m.map((p) => [p.id, p.text, p.gone])).toEqual([['a', 'mới', undefined], ['b', undefined, true], ['c', undefined, undefined]])
  })
})

describe('tìm trong bản số hóa', () => {
  const book = scanText([pg('b', { label: '53', text: 'khởi đầu câu.' }), pg('c', { label: '54', text: 'phần hai kết thúc' }), pg('a', { label: 'iv', text: 'phần một' }), pg('d', { label: '90', text: 'ở nơi khác' })])
  test('số trang in theo từng chỗ khớp', () => {
    expect(hitPage(searchText(book, compileQuery('phần một')!).hits[0])).toEqual({ page: 'iv', source: 'print' })
    expect(hitPage(searchText(book, compileQuery('đầu câu phần hai')!).hits[0]).page).toBe('53-54')
  })
  test('không ghép chữ qua khoảng trang thiếu', () => expect(searchText(book, compileQuery('kết thúc ở nơi')!).total).toBe(0))
})

test('địa chỉ trang số hóa', () => {
  const r = parseRoute('#/sach/X/so-hoa/abc')
  expect([r.openId, r.scan]).toEqual(['X', 'abc'])
  expect(formatRoute(r)).toBe('#/sach/X/so-hoa/abc')
  expect(formatRoute(parseRoute('#/sach/X/so-hoa'))).toBe('#/sach/X/so-hoa')
  expect(parseRoute('#/sach/X').scan).toBeNull()
})

test('lọc chữ máy đọc: bỏ trang bên, lấy số trang và dòng đầu trang, nối đoạn', () => {
  let y = 100
  const line = (text: string, x0 = 300, conf = 90, step = 60): OcrLine => {
    const w = text.split(' ')
    const dx = 1000 / w.length
    y += step
    return { text, confidence: conf, x0, y0: y, x1: x0 + 1000, y1: y + 40, words: w.map((t, i) => ({ text: t, confidence: conf, x0: x0 + i * dx, x1: x0 + (i + 1) * dx - 5 })) }
  }
  const head = line('13 Câu Vấn Đáp Phật Pháp')
  const a = line('dòng thứ nhất của đoạn đầu tiên')
  const b = line('dòng thứ hai của đoạn đầu tiên')
  b.words.unshift({ text: 'uấn', confidence: 80, x0: 20, x1: 90 })
  const c = line('Đoạn mới mở đầu bằng thụt dòng', 380)
  const d = line('dòng tiếp theo của đoạn thứ hai')
  const noise = line('~ ì', 300, 20)
  const num: OcrLine = { text: '93', confidence: 95, x0: 780, y0: 1900, x1: 830, y1: 1940, words: [{ text: '93', confidence: 95, x0: 780, x1: 830 }] }
  const r = cleanOcr([head, a, b, c, d, noise, num], 1600, 2100, 'Mười ba câu vấn đáp Phật pháp')
  expect(r.label).toBe('93')
  expect(r.head).toContain('Vấn Đáp')
  expect(r.text).toBe('dòng thứ nhất của đoạn đầu tiên dòng thứ hai của đoạn đầu tiên\n\nĐoạn mới mở đầu bằng thụt dòng dòng tiếp theo của đoạn thứ hai')
})
