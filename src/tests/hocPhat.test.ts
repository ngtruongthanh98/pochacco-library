import { describe, expect, it } from 'vitest'
import patthanaData from '../../public/hoc-phat/patthana-data.js?raw'
import patthanaUI from '../../public/hoc-phat/patthana-ui.js?raw'
import { readFileSync } from 'node:fs'
import reviewData from '../../public/hoc-phat/review-data.js?raw'

const patthanaCSS = readFileSync(new URL('../../public/hoc-phat/patthana.css', import.meta.url), 'utf8')
const sharedCSS = readFileSync(new URL('../../public/hoc-phat/styles.css', import.meta.url), 'utf8')

// Trang Học Phật là các tệp script thuần, nên nạp thẳng để thử.
/* eslint-disable @typescript-eslint/no-explicit-any */
const api = new Function(
  `${patthanaData}\n${reviewData};return {ptPrinted,ptOtherName,ptLessons,reviewGrade,reviewDay,reviewDayAfter,reviewDeck,reviewDue,makeConditionQuiz,mergeStudyData,sameScope}`,
)() as Record<string, any>

const empty = () => ({
  readings: [], notes: [], videos: [], projects: [], researchSources: [], researchJournal: [], words: [],
  progress: {}, schedule: {}, suttas: {}, terms: [], hiddenSampleReadings: [], conditions: [], lastReading: 'tam-tang', lastSutta: null,
}) as any
const at = (n: number) => `2026-12-22T0${n}:00:00.000Z`

describe('lịch ôn', () => {
  const now = new Date(2026, 11, 30, 23, 30)
  it('nhớ thì giãn dần, khó thì giữ bậc, quên thì về đầu và hỏi lại trong ngày', () => {
    const a = api.reviewGrade(null, 'good', now)
    expect(a).toMatchObject({ step: 1, due: '2026-12-31' })
    expect(api.reviewGrade(a, 'good', now)).toMatchObject({ step: 2, due: '2027-01-02' })
    expect(api.reviewGrade({ step: 3 }, 'hard', now)).toMatchObject({ step: 3, due: '2027-01-06' })
    expect(api.reviewGrade({ step: 5 }, 'again', now)).toMatchObject({ step: 0, due: '2026-12-30' })
    expect(api.reviewGrade({ step: 6 }, 'good', now).step).toBe(6)
  })
  it('thẻ mới hoặc tới hạn thì cần ôn', () => {
    const schedule = { 'd-hetu': { step: 1, due: '2026-12-22' }, 'd-atthi': { step: 1, due: '2026-12-25' } }
    const deck = api.reviewDeck(api.ptLessons, [{ id: 'w', term: 'dukkha', meaning: 'khổ' }], schedule)
    expect(deck).toHaveLength(3)
    expect(api.reviewDue(deck, schedule, '2026-12-22').map((c: any) => c.id)).toEqual(['w', 'd-hetu'])
  })
})

it('câu hỏi 24 duyên có một đáp án đúng và không gài duyên cùng phạm vi', () => {
  for (let run = 0; run < 60; run++)
    for (const q of api.makeConditionQuiz(api.ptLessons, 24)) {
      expect(new Set(q.options).size).toBe(4)
      expect(q.options).toContain(q.answer)
      if (q.kind !== 'mechanism') continue
      const others = api.ptLessons.filter((l: any) => q.options.includes(l.vi) && l.id !== q.lesson)
      expect(others.some((l: any) => api.sameScope(l.id, q.lesson))).toBe(false)
    }
})

describe('gộp dữ liệu giữa hai máy', () => {
  const word = (id: string, meaning = 'nghĩa', n = 1) => ({ id, term: id, meaning, updated: at(n) })
  it('giữ mục thêm ở cả hai bên, và mục đã xóa không sống lại', () => {
    const base = { ...empty(), words: [word('a'), word('b')] }
    const mine = { ...empty(), words: [word('b'), word('c')] }
    const theirs = { ...empty(), words: [word('a'), word('b'), word('d')] }
    expect(api.mergeStudyData(base, mine, theirs).words.map((w: any) => w.id).sort()).toEqual(['b', 'c', 'd'])
  })
  it('sửa thắng xóa; cùng sửa thì bản mới hơn thắng', () => {
    const base = { ...empty(), words: [word('a'), word('b')] }
    const mine = { ...empty(), words: [word('b', 'máy này', 2)] }
    const theirs = { ...empty(), words: [word('a', 'đã sửa', 2), word('b', 'máy kia', 3)] }
    const out = api.mergeStudyData(base, mine, theirs).words
    expect(out.find((w: any) => w.id === 'a').meaning).toBe('đã sửa')
    expect(out.find((w: any) => w.id === 'b').meaning).toBe('máy kia')
  })
  it('hai máy cùng viết bản thảo thì không mất chữ nào, dàn ý và nguồn được gộp', () => {
    const project = (draft: string, n: number, outline: any[] = []) => ({ id: 'p', title: 'Đề tài', draft, outline, sources: [], citations: [], updated: at(n) })
    const base = { ...empty(), projects: [project('Mở đầu.', 1)] }
    const out = api.mergeStudyData(base, { ...empty(), projects: [project('Mở đầu. Ý một.', 2, [{ id: 'x' }])] }, { ...empty(), projects: [project('Mở đầu. Ý hai.', 3, [{ id: 'y' }])] }).projects[0]
    expect(out.draft).toContain('Ý một.')
    expect(out.draft).toContain('Ý hai.')
    expect(out.outline.map((o: any) => o.id).sort()).toEqual(['x', 'y'])
  })
  it('chỉ một bên sửa thì lấy bên đó dù đồng hồ lệch', () => {
    const base = { ...empty(), schedule: { w: { step: 1, updated: at(5) } } }
    const theirs = { ...empty(), schedule: { w: { step: 2, updated: at(1) } } }
    expect(api.mergeStudyData(base, structuredClone(base), theirs).schedule.w.step).toBe(2)
  })
  it('máy mới chưa có gì thì nhận đủ, không xóa của kho', () => {
    const theirs = { ...empty(), words: [word('a')], conditions: ['hetu'], suttas: { mn10: { done: '2026-12-22', updated: at(1) } } }
    const out = api.mergeStudyData(undefined, empty(), theirs)
    expect(out.words).toHaveLength(1)
    expect(out.conditions).toEqual(['hetu'])
    expect(out.suttas.mn10.done).toBe('2026-12-22')
  })
  it('giữ bài đọc nếu máy kia vừa ghi chú vào bài đó', () => {
    const reading = { id: 'r', title: 'Bài', updated: at(1) }
    const base = { ...empty(), readings: [reading] }
    const out = api.mergeStudyData(base, empty(), { ...empty(), readings: [reading], notes: [{ id: 'n', course: 'r', text: 'x', updated: at(2) }] })
    expect(out.readings).toHaveLength(1)
  })
})

it('đủ tên và số trang bản in của 24 duyên; tám tên khác với tên dùng ở bài học', () => {
  expect(Object.keys(api.ptPrinted.names)).toEqual(api.ptLessons.map((l: any) => l.id))
  expect(api.ptLessons.map(api.ptOtherName).filter(Boolean)).toEqual(['Liên tiếp duyên', 'Đồng sanh duyên', 'Cố hưởng duyên', 'Quả duyên', 'Thực duyên', 'Thiền duyên', 'Đạo duyên', 'Ly duyên'])
})

describe('font Unicode của trình đọc 24 duyên', () => {
  it('dùng font đọc chung cho Pāḷi, bản dịch và tiêu đề Pāḷi', () => {
    expect(patthanaCSS).toMatch(/\.pt-pali-title\{[^}]*font:[^;}]*var\(--serif\)/)
    expect(patthanaCSS).toMatch(/\.pt-pali,\.pt-translation\{[^}]*font:[^;}]*var\(--serif\)/)
    expect(patthanaCSS).toMatch(/\.pt-text-source\{[^}]*font-family:var\(--sans\)/)
    expect(sharedCSS).toContain('fonts/noto-serif-reader.woff2')
    expect(sharedCSS).toContain('fonts/noto-sans-regular.woff')
    expect(sharedCSS).toContain('fonts/noto-sans-bold.woff')
  })
  it('giữ nguyên dấu tiếng Việt trong cả 24 bản diễn nghĩa', () => {
    const reader = new Function(`
      const esc = x => String(x ?? '')
      ${patthanaData}\n${patthanaUI}
      return {ptLessons, ptLanguageContent, ptView}
    `)()
    for (const lesson of reader.ptLessons) {
      const html = reader.ptLanguageContent(lesson)
      expect(html).toContain('class="pt-text-source" lang="vi"')
      expect(html).toContain('VIỆT DỊCH DIỄN NGHĨA · BIÊN SOẠN MỚI')
      expect(html).toContain(lesson.viText)
      expect(lesson.viText).toBe(lesson.viText.normalize('NFC'))
      expect(html).not.toContain('\uFFFD')
    }
    expect(reader.ptLessons.find((l: any) => l.id === 'anantara').viText).toBe(
      'Nhãn thức và các tâm sở tương ưng, khi đã diệt, làm điều kiện cho ý giới và các tâm sở tiếp theo.',
    )
    reader.ptView.tab = 'pali'
    expect(reader.ptLanguageContent(reader.ptLessons[3])).toContain('lang="pi" class="pt-pali"')
    reader.ptView.tab = 'en'
    expect(reader.ptLanguageContent(reader.ptLessons[3])).toContain('class="pt-text-source" lang="en"')
    reader.ptView.tab = 'tinh-su'
    expect(reader.ptLanguageContent(reader.ptLessons[3])).toContain('class="pt-text-source" lang="vi"')
  })
})
