import { describe, expect, it } from 'vitest'
import data from '../../public/hoc-phat/lesson-data.js?raw'
import ui from '../../public/hoc-phat/lesson-ui.js?raw'
import summary from '../../public/hoc-phat/summary-ui.js?raw'
import research from '../../public/hoc-phat/research-data.js?raw'
import app from '../../public/hoc-phat/app.js?raw'
import html from '../../public/hoc-phat/index.html?raw'

/* eslint-disable @typescript-eslint/no-explicit-any */
const api = new Function(`
  const esc = (x) => String(x ?? '').replace(/[&<>"']/g, c => '&#'+c.charCodeAt(0)+';')
  const localStorage = { getItem: () => '["tam-tang","tam-tang","bogus"]' }
  const entryAt = {code:1}, canonName = e => e[3]
  const icon = () => '', progressBar = () => '', researchBase = '#/nghien-cuu'
  ${research}
  const areaById = id => researchAreas.find(a => a.id===id)
  const chapterById = (area,id) => area.chapters.find(c => c.id===id)
  const researchHref = (a,c,t) => researchBase+'/'+a.id+(c?'/'+c.id:'')+'?tab='+t
  ${summary}\n${data}\n${ui}
  return {dhammaLessons,dhammaTracks,dhammaProgress,dhammaHref,dhammaPage,parseDiagram,areaById,chapterById,canonLocationDiagram}
`)() as Record<string, any>

describe('giáo trình Tam tạng và Vi diệu pháp', () => {
  it('21 bài riêng, sơ đồ hợp lệ, dẫn nguồn và tự kiểm tra', () => {
    expect(api.dhammaLessons).toHaveLength(21)
    expect(new Set(api.dhammaLessons.map((l: any) => l.id)).size).toBe(21)
    for (const l of api.dhammaLessons) {
      expect(api.dhammaTracks[l.track]).toBeTruthy()
      expect(l.body.length).toBeGreaterThan(100)
      expect(l.example && l.question && l.answer).toBeTruthy()
      expect(new URL(l.url).protocol).toBe('https:')
      expect(l.diagrams.length).toBeGreaterThan(0)
      for (const d of l.diagrams) expect(api.parseDiagram(d)).toBeTruthy()
      for (const ref of l.refs) {
        if (ref==='@24-duyen') continue
        const [area,section] = ref.split('/')
        expect(api.areaById(area),ref).toBeTruthy()
        if (section) expect(api.chapterById(api.areaById(area),section),ref).toBeTruthy()
      }
      const output = api.dhammaPage(l.track,l.id)
      expect(output).toContain('Sơ đồ kiến thức')
      expect(output).toContain('Xem lời giải')
      expect(output).toContain('data-action="dhamma-complete"')
    }
  })
  it('tiến độ không nhận ID lạ hoặc trùng, định vị có tiêu đề an toàn', () => {
    expect(api.dhammaProgress()).toEqual(['tam-tang'])
    expect(api.dhammaHref('abhidhamma','tam')).toBe('#/abhidhamma?bai=tam')
    const diagram = api.canonLocationDiagram({title:'Tạng Kinh'},{title:'Trung Bộ'},['mn1','MN 1','','<script>'],'')
    expect(diagram).toContain('MN 1')
    expect(diagram).not.toContain('<script>')
  })
  it('trang tải dữ liệu và UI trước app, có điều hướng và thao tác tiến độ', () => {
    expect(html.indexOf('lesson-data.js')).toBeLessThan(html.indexOf('lesson-ui.js'))
    expect(html.indexOf('lesson-ui.js')).toBeLessThan(html.indexOf('app.js'))
    expect(app).toContain("dhammaPage(path.slice(2),id)")
    expect(app).toContain("dhammaToggle(value)")
  })
})
