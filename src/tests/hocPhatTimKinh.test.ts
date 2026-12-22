/// <reference types="node" />
import { describe, expect, it } from 'vitest'
import { gunzipSync } from 'node:zlib'
import { readFileSync, readdirSync } from 'node:fs'
import guideData from '../../public/hoc-phat/guide-data.js?raw'
import canonUi from '../../public/hoc-phat/canon-ui.js?raw'

/* eslint-disable @typescript-eslint/no-explicit-any */
const load = (path: string) => JSON.parse(gunzipSync(readFileSync('public/hoc-phat/' + path + '.json.gz')).toString('utf8'))
const search = canonUi.slice(canonUi.indexOf('function canonCodeParts'), canonUi.indexOf('function canonResultPane'))
const api = new Function(
  `${guideData}
   const normalize = foldText, entryAt = { id: 0, code: 1, pali: 2, vietnamese: 3, english: 4, group: 5 }
   ${search};return {suttaNicknames,guideSteps,canonTotals,sectionOfText,readingCounts,canonRanked,canonFilter}`,
)() as Record<string, any>
const sections = readdirSync('public/hoc-phat/canon').map(f => f.replace('.json.gz', ''))
const books = Object.fromEntries(sections.map(s => [s, { data: load('canon/' + s), summaries: load('tom-tat/' + s) }]))
const find = (text: string) => sections
  .flatMap(s => api.canonRanked(books[s].data, text, books[s].summaries))
  .sort((a: any, b: any) => b[0] - a[0]).map((r: any) => r[1][0])

describe('tìm bài kinh', () => {
  it.each([
    ['MN 10', 'mn10'], ['mn10', 'mn10'], ['SN 56.11', 'sn56.11'], ['Bát Chánh Đạo', 'sn45.8'], ['bat chanh dao', 'sn45.8'],
    ['chuyển pháp luân', 'sn56.11'], ['kinh chuyển pháp luân', 'sn56.11'], ['thập nhị nhân duyên', 'sn12.2'], ['kinh từ bi', 'snp1.8'],
    ['metta sutta', 'snp1.8'], ['kinh lửa', 'sn35.28'], ['tứ niệm xứ', 'mn10'], ['ruộng phước', 'mn142'], ['Aṅgulimāla', 'mn86'],
  ])('%s ra %s đầu tiên', (text, id) => expect(find(text)[0]).toBe(id))
  it('gõ có dấu thì không lẫn chữ khác dấu', () => {
    const found = find('hạt cải')
    expect(found[0]).toBe('thi-ap22')
    expect(found).not.toContain('sn22.15')
  })
  it('tìm được chữ chỉ có trong lời tóm tắt', () => expect(find('nước mắt đã đổ')).toContain('sn15.3'))
  it('không có thì trả về rỗng', () => expect(find('xyzabc')).toEqual([]))
  it('lọc theo nhóm vẫn giữ thứ tự khớp', () => {
    const { data, summaries } = books['tuong-ung-bo']
    const group = data.entries.find((e: any) => e[0] === 'sn35.28')[5]
    const list = api.canonFilter(data, new URLSearchParams({ q: 'lửa', 'nhom-vb': group }), summaries)
    expect(list.length).toBeGreaterThan(0)
    expect(list.every((e: any) => e[5] === group)).toBe(true)
  })
})

it('tên quen gọi và lộ trình chỉ tới bài có thật, có tóm tắt', () => {
  const ids = [...api.suttaNicknames.flatMap(([, list]: any) => list), ...api.guideSteps.map((s: any) => s.id)]
  for (const id of ids) expect(books[api.sectionOfText(id)].summaries.own[id], id).toBeTruthy()
  expect(new Set(api.guideSteps.map((s: any) => s.id)).size).toBe(30)
})

it('đếm tiến độ đúng bộ cho mọi mã', () => {
  for (const s of sections) {
    expect(api.canonTotals[s], s).toBe(books[s].data.entries.length)
    for (const [id] of books[s].data.entries) expect(api.sectionOfText(id), id).toBe(s)
  }
  expect(api.readingCounts({ mn10: { done: '2026-12-23' }, mn11: { done: '' }, 'tha-ap3': { done: '2026-12-23' } })).toEqual({ 'trung-bo': 1, 'tieu-bo': 1 })
})

it('gõ mã thì chỉ ra đúng bài ấy', () => {
  expect(find('MN 10')).toEqual(['mn10'])
  expect(find('AN 4.41')).toEqual(['an4.41'])
  expect(find('Tha Ap 22')[0]).toBe('tha-ap22')
})
