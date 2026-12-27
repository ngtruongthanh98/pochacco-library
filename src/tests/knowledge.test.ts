import { describe, expect, test } from 'vitest'
import { mergeLearned } from '../data/learning'
import { PAGES, pageOf, seeAlso } from '../knowledge'
import { sourcesOf, volumeTitle } from '../knowledge/sources'
import { KHMER, NAM_BO, SHORT, STAGES, UNITS } from '../knowledge/namBo'
import { POINTS, SHAPES } from '../knowledge/namBoShapes'
import { CULTURE } from '../knowledge/culture'
import { GEO_VN, VN_UNITS } from '../knowledge/geoVietnam'
import { TG_MAP, VN_MAP } from '../knowledge/maps'
import { VN_SHAPES } from '../knowledge/vietnamShapes'
import { layout } from '../knowledge/layout'
import { PHILOSOPHY } from '../knowledge/philosophy'
import { QIDS } from '../knowledge/qids'
import { formatRoute, parseRoute } from '../router'
import { booksFor, findWork } from '../search/knowledgeBooks'
import { missing } from '../components/KnowledgeExtras'
import { CONTINENTS, COUNTRY_NAMES, HAN_NAMES } from '../knowledge/countryNames'
import { TG_REGIONS } from '../knowledge/geoWorld'
import { guessable, nameQuestion, searchNames } from '../search/countryNames'
import type { Book } from '../types/book'

describe.each(PAGES)('dữ liệu chuyên trang $title', (k) => {
  const ids = new Set(k.items.map((i) => i.id))
  test('mã không trùng, dòng có thật, năm hợp lý', () => {
    expect(ids.size).toBe(k.items.length)
    const lanes = new Set(k.lanes.map((l) => l.id))
    for (const i of k.items) {
      expect(lanes.has(i.lane), i.id).toBe(true)
      expect((i.to ?? i.from) >= i.from, i.id).toBe(true)
      if (k.ticks.length) expect(i.from >= k.ticks[0] && (i.to ?? i.from) <= 2030, i.id).toBe(true)
      expect(!!i.people?.length || !!i.words?.length, `${i.id} không có cách tìm sách`).toBe(true)
      expect(!!i.ideas?.length || (!!i.why?.length && !!i.how?.length && !!i.then?.length), i.id).toBe(true)
    }
  })
  test('liên kết và mạch trỏ tới mục có thật, không lặp, mục nào cũng có liên kết', () => {
    const seen = new Set<string>()
    for (const [a, b] of k.links) {
      expect(ids.has(a) && ids.has(b), `${a} → ${b}`).toBe(true)
      expect(seen.has(`${a}|${b}`), `${a} → ${b} lặp`).toBe(false)
      seen.add(`${a}|${b}`)
    }
    for (const t of k.threads) for (const [s] of t.steps) expect(ids.has(s), `${t.id}: ${s}`).toBe(true)
    const linked = new Set(k.links.flatMap(([a, b]) => [a, b]))
    expect([...ids].filter((i) => !linked.has(i))).toEqual([])
  })
  test('quan hệ không đi ngược thời gian', () => {
    const at = new Map(k.items.map((i) => [i.id, i]))
    expect(k.links.filter(([a, b]) => at.get(a)!.from > (at.get(b)!.to ?? at.get(b)!.from)).map((l) => l.join(' → '))).toEqual([])
  })
})

describe('ghép sách với mục', () => {
  const bk = (id: string, title: string, o: Partial<Book> = {}) => ({ id, title, type: 'book', holdings: [{ kind: 'print' }], status: 'owned', categories: ['triet-phuong-tay'], ...o }) as unknown as Book
  const au = (s: string) => ({ authors: [{ literal: s }] })
  const books = [
    bk('1', 'Thơ Hàn Mặc Tử', au('Hàn Mặc Tử')),
    bk('2', 'Mặc học'),
    bk('3', 'Phê phán lý tính thuần túy', au('Immanuel Kant')),
    bk('4', 'Triết học Kant', au('Trần Thái Đỉnh')),
    bk('5', 'Tư bản', au('C. Mác')),
    bk('6', 'Giáo trình triết học Mác - Lênin', au('Khoa Triết học Mác')),
    bk('7', 'Người Mạc ở Hải Dương'),
  ]
  const find = (id: string) => booksFor(PHILOSOPHY.items.find((i) => i.id === id)!, books, 'triet-hoc').map((h) => [h.book.id, h.own])
  test('không lẫn người trùng một phần tên', () => expect(find('mac-tu')).toEqual([['2', false]]))
  test('sách của người đó xếp trước sách viết về người đó', () => expect(find('kant')).toEqual([['3', true], ['4', false]]))
  test('tên viết tắt nhận ra được, tên khoa thì không tính là tác giả', () => expect(find('marx')).toEqual([['5', true], ['6', false]]))
  test('tác phẩm có trong tủ', () => {
    const kant = PHILOSOPHY.items.find((i) => i.id === 'kant')!
    expect(findWork('Phê phán lý tính thuần túy', books, booksFor(kant, books, 'triet-hoc'))?.id).toBe('3')
    expect(findWork('Đạo đức học', books, [])).toBeUndefined()
  })
})

test.each(PAGES)('sơ đồ $title: không ô nào đè ô nào', (k) => {
  const { placed } = layout(k)
  expect(placed).toHaveLength(k.items.length)
  for (const a of placed) for (const b of placed) if (a !== b && a.y === b.y) expect(a.x + a.w <= b.x || b.x + b.w <= a.x, `${a.item.id} / ${b.item.id}`).toBe(true)
})
test('mục có bài Wikipedia thì có mã Wikidata, và mã mục không trùng giữa các chuyên trang', () => {
  const all = PAGES.flatMap((k) => k.items)
  expect(all.filter((i) => !!i.wiki !== /^Q\d+$/.test(QIDS[i.id] ?? '')).map((i) => i.id)).toEqual([])
  expect(new Set(all.map((i) => i.id)).size).toBe(all.length)
})
test('dẫn sang chuyên trang khác trỏ tới mục có thật và xem được từ cả hai phía', () => {
  for (const k of PAGES) for (const i of k.items) for (const r of i.see ?? []) expect(pageOf(r.split('/')[0])?.items.some((x) => x.id === r.split('/')[1]), `${i.id} → ${r}`).toBe(true)
  expect(seeAlso('lich-su', 'champa').map((r) => r.item.id)).toContain('nguoi-cham')
  expect(seeAlso('van-hoa', 'nguoi-cham').map((r) => r.item.id)).toEqual(expect.arrayContaining(['champa', 'cham-nam-bo']))
})
test.each([260, 330, 700, 1000])('sơ đồ theo mảng vừa bề ngang %i', (w) => {
  const { placed } = layout(CULTURE, w)
  expect(placed.filter((p) => p.x + p.w > w - 11).map((p) => p.item.id)).toEqual([])
  for (const a of placed) for (const b of placed) if (a !== b && a.y === b.y) expect(a.x + a.w <= b.x || b.x + b.w <= a.x).toBe(true)
})
test('gộp tiến độ học: lần đổi sau thắng', () => {
  expect(mergeLearned({ a: { on: true, at: '1' }, b: { on: true, at: '3' } }, { a: { on: false, at: '2' }, b: { on: false, at: '2' } })).toEqual({ a: { on: false, at: '2' }, b: { on: true, at: '3' } })
})
test('địa chỉ chuyên trang', () => {
  for (const h of ['#/triet-hoc', '#/triet-hoc/kant', '#/lich-su/mach/giu-nuoc', '#/lich-su/on', '#/van-hoa/mach/khmer', '#/mac-lenin/hang-hoa', '#/chuyen-trang', '#/dat-nam-bo/chua-doi', '#/dia-ly-viet-nam/vn-hoang-sa', '#/dia-ly-the-gioi/mach/cua-ngo', '#/chinh-tri/ct-asean', '#/ai-cong-nghe/mach/marx-feenberg', '#/lao-dong-ngon-ngu/ll-chi-dan', '#/my-hoc/mh-kant', '#/van-hoc/vh-kieu', '#/ho-chi-minh-va-dang/hd-di-chuc', '#/kinh-te-hoc/kt-keynes', '#/tu-tuong-phuong-dong/pd-vo-nga', '#/ton-giao/tn-cao-dai', '#/ngon-ngu-dich-thuat/nd-venuti', '#/phuong-phap-nghien-cuu/pp-cau-hoi', '#/phuong-phap-nghien-cuu/mach/truoc-khi-gui', '#/ngon-ngu-dich-thuat/mach/tu-dich', '#/ton-giao/mach/nam-bo', '#/tu-tuong-phuong-dong/mach/cai-ta', '#/van-hoc/mach/cach-doc', '#/my-hoc/mach/may-ve', '#/lao-dong-ngon-ngu/mach/hoi-ai']) expect(formatRoute(parseRoute(h))).toBe(h)
})

test('mỗi chuỗi khái niệm chính đi theo mục có thật; hai khái niệm liền nhau đều có trong sơ đồ', () => {
  for (const k of PAGES) {
    const ids = new Set(k.items.map((i) => i.id))
    for (const s of k.spines ?? []) for (const id of s.ids) expect(ids.has(id), id).toBe(true)
  }
})
test('chỗ dẫn tác phẩm gốc: tên tập, trang và tệp để mở', () => {
  expect(volumeTitle('M25 I')).toBe('C. Mác và Ph. Ăngghen Toàn tập - Tập 25 - Phần I')
  expect(volumeTitle('L27')).toBe('V.I. Lênin Toàn tập - Tập 27')
  for (const i of PAGES.flatMap((k) => k.items)) for (const [v, , pages, pdf] of i.src ?? []) expect(/^[ML]\d+( II?)?$/.test(v) && /^\d+(-\d+)?$/.test(pages) && pdf > 0, `${i.id} ${v}`).toBe(true)
  const book = { id: 'x', title: volumeTitle('M23'), status: 'owned', holdings: [{ kind: 'print' }, { kind: 'ebook', format: 'pdf', storage: 'gdrive', fileId: 'f' }] } as never
  const [a, b] = sourcesOf([['M23', 'c', '71-80', 41], ['M24', 'c', '45', 19]], [book])
  expect([a.at, a.fileId, a.shifted, b.book, b.at]).toEqual([1, 'f', true, undefined, -1])
})

test('bản đồ Nam Bộ: mỗi vùng thuộc đúng một đơn vị mới, một chặng khai phá và có trang riêng', () => {
  const ids = Object.keys(SHAPES).sort()
  const items = new Set(NAM_BO.items.map((i) => i.id))
  expect(ids).toHaveLength(19)
  expect(UNITS.flatMap((u) => u.parts).sort()).toEqual(ids)
  expect(STAGES.flatMap((s) => s.add).sort()).toEqual(ids)
  expect(Object.keys(SHORT).sort()).toEqual(ids)
  expect([...ids, ...STAGES.map((s) => s.item), ...Object.keys(POINTS)].filter((id) => !items.has(id))).toEqual([])
  expect(Object.keys(KHMER).filter((id) => !ids.includes(id))).toEqual([])
})

describe('bản đồ địa lý', () => {
  test('Việt Nam: đủ 34 tỉnh, thành, chín thành phố, và có hai quần đảo', () => {
    const units = Object.keys(VN_UNITS)
    expect(units).toHaveLength(34)
    expect(Object.values(VN_UNITS).filter((u) => u.city)).toHaveLength(9)
    expect(Object.keys(VN_SHAPES).sort()).toEqual([...units, 'vn-hoang-sa', 'vn-truong-sa'].sort())
    expect(VN_MAP.always).toEqual(['vn-hoang-sa', 'vn-truong-sa'])
    expect([GEO_VN.items.find((i) => i.id === 'vn-hoang-sa')!.when, GEO_VN.items.find((i) => i.id === 'vn-truong-sa')!.when]).toEqual(['đặc khu Hoàng Sa, thành phố Đà Nẵng', 'đặc khu Trường Sa, tỉnh Khánh Hòa'])
  })
  test('thế giới: có Hoàng Sa, Trường Sa của Việt Nam', () => {
    expect(TG_MAP.notes.map((n) => n.full)).toEqual(['Quần đảo Hoàng Sa (Việt Nam)', 'Quần đảo Trường Sa (Việt Nam)'])
  })
  test.each([VN_MAP, TG_MAP])('$label: vùng và điểm đều có trang và nằm trong bản đồ', (m) => {
    const ids = new Set(m.page.items.map((i) => i.id))
    const [, , w, h] = m.views[0].box
    for (const [id, s] of Object.entries(m.shapes)) expect(ids.has(id) && !!m.names[id] && s.x > 0 && s.x < w && s.y > 0 && s.y < h && s.d.length > 10, id).toBe(true)
    for (const l of m.layers) for (const p of l.points ?? []) expect(!!m.points[p] && ids.has(m.pointItem?.[p]?.item ?? p), `${l.id}: ${p}`).toBe(true)
    for (const n of m.notes) if (n.item) expect(n.item.includes('/') ? GEO_VN.items.some((i) => i.id === n.item!.split('/')[1]) : ids.has(n.item), n.text).toBe(true)
  })
})

test('bảng lập trường: mỗi hàng là một mục có thật, đủ ô', () => {
  for (const k of PAGES) {
    const ids = new Set(k.items.map((i) => i.id))
    for (const [id, ...cells] of k.stances?.rows ?? []) {
      expect(ids.has(id), id).toBe(true)
      expect(cells.length, id).toBe(k.stances!.heads.length)
    }
  }
})
test('tài liệu còn thiếu tự ẩn khi thư viện đã có', () => {
  const item = PAGES.find((k) => k.key === 'lao-dong-ngon-ngu')!.items.find((i) => i.id === 'll-tomasello')!
  expect(missing(item, [])).toHaveLength(1)
  expect(missing(item, [{ id: 'x', title: 'Origins of Human Communication', holdings: [], categories: [] } as unknown as Book])).toHaveLength(0)
})

test('cùng tủ sách nhưng khác nhan đề thì không gộp, các tập của một nhan đề thì gộp', () => {
  const b = (id: string, title: string) => ({ id, title, series: 'Đại Tạng Kinh', holdings: [], categories: ['triet-phuong-tay'] }) as unknown as Book
  const item = { id: '', name: '', lane: '', from: 0, line: '', wiki: '', words: ['Kinh Tăng Chi Bộ', 'Kinh Tương Ưng Bộ'] }
  const hits = booksFor(item, [b('1', 'Kinh Tăng Chi Bộ, Tập I'), b('2', 'Kinh Tăng Chi Bộ, Tập II'), b('3', 'Kinh Tương Ưng Bộ, Tập I')], 'triet-hoc')
  expect(hits.map((h) => [h.book.id, h.more.length])).toEqual([['1', 1], ['3', 0]])
})

describe('tên nước', () => {
  test('đủ 195 nước và 4 nơi khác, không trùng, khu vực nào cũng có trên bản đồ', () => {
    expect(COUNTRY_NAMES).toHaveLength(199)
    expect(new Set(COUNTRY_NAMES.map((c) => c.name)).size).toBe(199)
    const regions = CONTINENTS.flatMap(([, r]) => r)
    expect([...new Set(COUNTRY_NAMES.map((c) => c.region))].sort()).toEqual([...regions].sort())
    expect(Object.keys(TG_REGIONS).filter((r) => !regions.includes(r))).toEqual(['tg-nam-cuc'])
    expect(COUNTRY_NAMES.filter((c) => c.kind === 'ro' && c.sure).map((c) => c.name)).toEqual([])
    expect(HAN_NAMES.filter(([, han]) => !/^\p{Script=Han}+$/u.test(han))).toEqual([])
  })
  test('tìm không dấu theo tên và theo nghĩa', () => {
    expect(searchNames(COUNTRY_NAMES, 'su tu').map((c) => c.name)).toEqual(['Singapore', 'Sierra Leone'])
    expect(searchNames(COUNTRY_NAMES, 'viet nam', ['tg-dong-nam-a'])).toHaveLength(1)
  })
  test('câu đố: bốn lựa chọn khác nhau, có đáp án, nghĩa không để lộ tên', () => {
    for (const [, regions] of [...CONTINENTS, ['', undefined] as const]) {
      const list = searchNames(COUNTRY_NAMES, '', regions as string[] | undefined)
      for (let i = 0; i < 40; i++) {
        const q = nameQuestion(list)!
        expect(new Set(q.options).size).toBe(4)
        expect(q.options).toContain(q.answer.name)
        expect(q.answer.sure).toBe(true)
      }
    }
    expect(COUNTRY_NAMES.filter((c) => ['Thái Lan', 'Lào', 'Việt Nam', 'Vatican'].includes(c.name) && guessable(c))).toEqual([])
  })
})
