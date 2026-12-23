import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { b64ToUtf8 } from '../data/githubStore'
import { fillLabels } from '../components/ScanAdd'
import { findGaps, gapText, inOrder, labelPlace, mergePages, nextLabel, photoRepoProblem, repeated, romanToInt, saveScan, scanText, toRoman, type ScanPage } from '../data/scan'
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

describe('ghi vào các kho', () => {
  const cfg = { owner: 'o', repo: 'pochacco-library-data', token: 't' }
  type Repo = { files: Map<string, string>; head: number; blobs: string[]; trees: { path: string; sha: string | null }[][] }
  let repos: Record<string, Repo>
  let order: string[]
  beforeEach(() => {
    const mk = (): Repo => ({ files: new Map(), head: 0, blobs: [], trees: [] })
    repos = { 'pochacco-library-data': mk(), 'pochacco-library-photos': mk(), 'pochacco-library-texts': mk() }
    order = []
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
      const [, name, path] = /repos\/o\/([^/?]+)\/?([^?]*)/.exec(url)!
      const r = repos[name]
      const J = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status })
      if (!r) return J({}, 404)
      const body = init?.body ? JSON.parse(String(init.body)) : null
      if (!path) return J({})
      if (path === 'git/blobs') return J({ sha: String(r.blobs.push(body.content) - 1) })
      if (path.startsWith('git/ref/')) return J({ object: { sha: `h${r.head}` } })
      if (path === 'git/trees') return J({ sha: String(r.trees.push(body.tree) - 1) })
      if (path === 'git/commits') return J({ sha: body.tree })
      if (path.startsWith('git/commits/')) return J({ tree: { sha: 't' } })
      if (path.startsWith('git/refs/')) {
        for (const f of r.trees[Number(body.sha)]) if (f.sha === null) r.files.delete(f.path)
          else r.files.set(f.path, r.blobs[Number(f.sha)])
        r.head++
        order.push(name)
        return J({})
      }
      const file = path.replace('contents/', '')
      if (r.files.has(file)) return new Response(b64ToUtf8(r.files.get(file)!))
      const kids = [...r.files.keys()].filter((k) => k.startsWith(`${file}/`))
      return kids.length ? J(kids.map((k) => ({ name: k.slice(file.length + 1), type: 'file' }))) : J({}, 404)
    })
  })
  afterEach(() => vi.unstubAllGlobals())
  const names = (r: string) => [...repos[r].files.keys()].sort()

  test('ảnh vào kho ảnh trước, thông tin vào kho dữ liệu, chữ vào kho chữ; xóa trang thì xóa ảnh', async () => {
    await saveScan(cfg, 'B', [pg('a', { label: '5', text: 'chữ' })], new Map([['a.jpg', new Blob(['ảnh'])]]), 'thêm')
    expect(order).toEqual(['pochacco-library-photos', 'pochacco-library-data', 'pochacco-library-texts'])
    expect(names('pochacco-library-photos')).toEqual(['scans/B/a.jpg'])
    expect(names('pochacco-library-data')).toEqual(['scans/B/index.json'])
    expect(names('pochacco-library-texts')).toEqual(['texts/scan-B.json.gz'])
    await saveScan(cfg, 'B', [pg('a', { at: '2', gone: true })], new Map(), 'xóa')
    expect(names('pochacco-library-photos')).toEqual([])
  })
  test('token chưa có quyền với kho ảnh thì báo rõ và không ghi gì', async () => {
    delete repos['pochacco-library-photos']
    expect(await photoRepoProblem(cfg)).toContain('pochacco-library-photos')
    await expect(saveScan(cfg, 'B', [pg('a')], new Map([['a.jpg', new Blob(['x'])]]), 'thêm')).rejects.toThrow('pochacco-library-photos')
    expect(names('pochacco-library-data')).toEqual([])
  })
})
