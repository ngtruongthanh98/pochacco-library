import { describe, expect, it } from 'vitest'
import { numberPages, toLines, type BookText } from '../data/pdfText'
import { respace } from '../data/respace'
import { fromTcvn3, isLegacyVi, repairLostU } from '../data/vnLegacy'
import { parseRoute, formatRoute } from '../router'
import { compileQuery, hitPage, searchApprox, searchText } from '../search/textSearch'

const book = (...pages: string[]): BookText => ({ v: 1, pages: pages.map((_, i) => [i + 1, i + 100]), text: pages.join('\f') })
const find = (b: BookText, q: string) => searchText(b, compileQuery(q)!)

describe('tìm trong nội dung sách', () => {
  const b = book('Mở đầu.\nNgười thợ làm ra đồ vật. Lao động bị tha\nhóa khiến anh ta xa lạ với chính mình. Câu sau.', 'Ở đây nói về hàng hoá 12, tiền tệ và kĩ thuật.', 'Câu này còn dở ở cuối', 'trang rồi sang trang mới. Hết.')
  it('khớp qua chỗ xuống dòng, trả đúng trang và trọn câu', () => {
    const { total, hits } = find(b, 'bị tha hóa')
    expect(total).toBe(1)
    expect(hits[0]).toMatchObject({ pdf: 1, printed: 100, match: 'bị tha hóa', quote: 'Lao động bị tha hóa khiến anh ta xa lạ với chính mình.' })
  })
  it('khớp qua chỗ sang trang', () => {
    expect(hitPage(find(b, 'cuối trang rồi').hits[0])).toEqual({ page: '102-103', source: 'print' })
  })
  it('coi hai cách đặt dấu và i, y cuối là một', () => {
    expect(find(b, 'hàng hóa').total).toBe(1)
    expect(find(b, 'kỹ thuật').total).toBe(1)
    expect(find(b, 'bị tha hoá').total).toBe(1)
  })
  it('gõ có dấu thì đúng dấu, gõ không dấu thì tìm rộng', () => {
    expect(find(b, 'tien te').total).toBe(1)
    expect(find(b, 'tiến tệ').total).toBe(0)
  })
  it('bỏ qua số chú thích chen giữa và không khớp nửa chữ', () => {
    expect(find(b, 'hàng hoá, tiền tệ').total).toBe(1)
    expect(find(b, 'lao độ').total).toBe(0)
  })
  it('không nhận ô trống hay một chữ cái', () => {
    expect(compileQuery('  ')).toBeNull()
    expect(compileQuery('a')).toBeNull()
  })
  it('tìm được câu trích lệch vài chữ', () => {
    const q = 'lao động đã bị tha hóa khiến anh ta trở nên xa lạ với chính mình'
    expect(find(b, q).total).toBe(0)
    const { hits } = searchApprox(b, q)
    expect(hits[0].printed).toBe(100)
    expect(searchApprox(b, 'một câu hoàn toàn khác không có ở đâu cả').hits).toEqual([])
  })
})

describe('bóc chữ từ PDF', () => {
  it('đổi phông TCVN3 sang Unicode', () => {
    expect(isLegacyVi('viÖc cña nh÷ng ng−êi c«ng nh©n trong x· héi t− b¶n chñ nghÜa ®· ®−îc')).toBe(true)
    expect(fromTcvn3('nh÷ng ng−êi c«ng nh©n')).toBe('những người công nhân')
  })
  it('điền lại chữ ư bị mất', () => {
    const lost = 'thơng nghiệp của nớc t bản '.repeat(40)
    expect(repairLostU(lost)).toContain('thương nghiệp của nước tư bản')
    expect(repairLostU('chuyện thơng')).toBe('chuyện thơng')
  })
  it('ghép lại chữ bị giãn nhờ vốn từ của sách', () => {
    const plain = 'chúng tôi đang nghiên cứu vấn đề của giai cấp công nhân\n'.repeat(400)
    expect(respace(`${plain}${'c h ú n g t ô i ng h iên c ứu\n'.repeat(6)}`).endsWith('chúng tôi nghiên cứu\n')).toBe(true)
  })
  it('nối chữ bị tách đôi lẻ tẻ nhưng không nối hai từ thật', () => {
    const plain = 'mỗi người cho rằng bản án này làm họ choán hết chỗ\n'.repeat(300)
    expect(respace(`${plain}những ngư ời khác đọc cho án`).endsWith('những người khác đọc cho án')).toBe(true)
  })
  it('gộp mảnh chữ thành dòng', () => {
    const p = (str: string, x: number, y: number) => ({ str, x, y, w: str.length * 5, h: 10 })
    expect(toLines([p('hai', 40, 100), p('Một', 0, 100), p('ba', 0, 80)])).toEqual(['Một hai', 'ba'])
  })
  it('chỉ nhận số trang nằm trong mạch tăng đều', () => {
    const raw = Array.from({ length: 10 }, (_, i) => ({ pdf: i + 1, lines: i === 4 ? ['Chương mới năm 1888', 'chữ'] : [`${i + 20} TIÊU ĐỀ`, 'chữ'] }))
    const out = numberPages(raw)
    expect(out.map((x) => x.printed)).toEqual([20, 21, 22, 23, 24, 25, 26, 27, 28, 29])
    expect(out[0].lines).toEqual(['chữ'])
  })
})

it('địa chỉ trang tìm trong sách đọc và ghi khớp nhau', () => {
  const h = '#/tim-trong-sach?trong=bo%3Avilenintoantap'
  expect(formatRoute(parseRoute(h))).toBe(h)
})
