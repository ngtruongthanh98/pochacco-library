/// <reference types="node" />
import { describe, expect, it } from 'vitest'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import libraryUi from '../../public/hoc-phat/library-ui.js?raw'
import summaryUi from '../../public/hoc-phat/summary-ui.js?raw'

/* eslint-disable @typescript-eslint/no-explicit-any */
const api = new Function(
  `const esc = v => String(v ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';')
   const entryAt = { id: 0, code: 1, group: 5 }
   ${summaryUi};return {parseDiagram,diagramMarkup,summaryPanel,summaryOverview}`,
)() as Record<string, any>

describe('sơ đồ', () => {
  it('đọc mạch, vòng, cây và bảng đối chiếu', () => {
    expect(api.parseDiagram('> Mạch | a > b: c > d')).toEqual({ kind: 'flow', title: 'Mạch', steps: ['a', 'b: c', 'd'] })
    expect(api.parseDiagram('o Vòng | a > b').kind).toBe('cycle')
    expect(api.parseDiagram(': Gốc | A = x; y | B')).toEqual({ kind: 'tree', title: 'Gốc', branches: [{ name: 'A', items: ['x', 'y'] }, { name: 'B', items: [] }] })
    expect(api.parseDiagram('vs Hai bên | A = x | B = y').kind).toBe('compare')
    expect(api.parseDiagram('không phải sơ đồ')).toBeNull()
  })
  it('chữ trong sơ đồ được thoát ký tự', () => {
    expect(api.diagramMarkup('> <b> | <i> > b')).not.toContain('<i>')
  })
})

describe('khung tóm tắt', () => {
  const summaries = {
    own: { mn10: ['Bốn niệm xứ.', ['> Mạch | a > b'], [['sati', 'niệm']]] },
    group: { sn36: ['Tương ưng về thọ.', [], []] }, en: { 'sn36.2': 'On feelings.' },
  }
  it('bài có tóm tắt riêng thì hiện sơ đồ và nút đưa vào ôn tập', () => {
    const html = api.summaryPanel(summaries, ['mn10', 'MN 10', '', '', '', 'mn'], 'Trung bộ')
    expect(html).toContain('sd-flow')
    expect(html).toContain('data-action="summary-words"')
    expect(html).not.toContain('chưa có tóm tắt riêng')
  })
  it('bài chưa có thì nói rõ và dùng tóm tắt của nhóm', () => {
    const html = api.summaryPanel(summaries, ['sn36.2', 'SN 36.2', '', '', '', 'sn36'], 'SN 36')
    expect(html).toContain('chưa có tóm tắt riêng')
    expect(html).toContain('Tóm tắt chung của SN 36')
    expect(html).toContain('On feelings.')
    expect(html).not.toContain('summary-words')
  })
  it('không có gì thì không hiện khung rỗng', () => {
    expect(api.summaryPanel({ own: {}, group: {}, en: {} }, ['x', 'x', '', '', '', 'y'], '')).toBe('')
    expect(api.summaryOverview(summaries, null, 'Trung bộ')).toBe('')
  })
})

describe('Thanh Tịnh Đạo và Đại Phật Sử', () => {
  const load = (path: string) => JSON.parse(gunzipSync(readFileSync('public/hoc-phat/' + path + '.json.gz')).toString('utf8'))
  it('mục nào cũng có tóm tắt; Thanh Tịnh Đạo có chánh văn, Đại Phật Sử có tập và trang', () => {
    const pali = load('van-ban/thanh-tinh-dao')
    const vism = load('tom-tat/thanh-tinh-dao').own
    for (const [id] of load('canon/thanh-tinh-dao').entries) {
      expect(pali[id].length, id).toBeGreaterThan(1)
      expect(vism[id], id).toBeTruthy()
    }
    const dps = load('tom-tat/dai-phat-su').own
    for (const entry of load('canon/dai-phat-su').entries) {
      expect(entry[8]).toMatch(/^(1A|1B|2|3|4|5|6A):\d+$/)
      expect(dps[entry[0]], entry[0]).toBeTruthy()
    }
  })
  it('mở đúng tập và trang trong thư viện, thiếu tập thì nói rõ', () => {
    const link = libraryUi.slice(libraryUi.indexOf('function chronicleLink'), libraryUi.indexOf('/** Chỗ chờ: điền sau'))
    const make = new Function('library', `const esc=String, libraryNotice=()=>'chờ', bookHref=b=>'#/sach/'+b.id, findHref=()=>'#/tim';${link};return chronicleLink`)
    const books = [{ id: 'x', volume: '2', match: 'đại phật sử – tập 2', files: [{ at: 0, id: 'tep' }] }]
    const chronicleLink = make({ status: 'ready', books, texts: new Map([['tep', 'sha']]) })
    expect(chronicleLink('2:171')).toContain('data-open-page="171"')
    expect(chronicleLink('2:171')).toContain('#/sach/x/doc/0')
    expect(chronicleLink('6A:5')).toContain('chưa có tệp của tập này')
    expect(make({ status: 'login', books: [], texts: new Map() })('2:171')).toContain('chờ')
  })
})
