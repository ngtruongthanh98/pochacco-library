import { describe, expect, it } from 'vitest'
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
