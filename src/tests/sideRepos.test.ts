import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { loadCoverUrl, uploadCover } from '../data/githubStore'
import { missingRepos, sideRepoName } from '../data/sideRepos'
import { listTexts, loadText } from '../data/textStore'

let repos: Record<string, Record<string, string>>
let calls: string[]
let cfg: { owner: string; repo: string; token: string }
beforeEach(() => {
  cfg = { owner: 'o', repo: 'thu-data', token: 't' }
  calls = []
  repos = { 'thu-data': {}, 'thu-covers': {}, 'thu-texts': {} }
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const [, name, path] = /repos\/o\/([^/?]+)\/?([^?]*)/.exec(url)!
    calls.push(`${init?.method ?? 'GET'} ${name}/${decodeURIComponent(path)}`)
    const r = repos[name]
    if (!r) return new Response('{}', { status: 404 })
    if (!path) return new Response('{}')
    const dir = /^git\/trees\/main:(.+)$/.exec(decodeURIComponent(path))?.[1]
    if (dir) {
      const tree = Object.keys(r).filter((k) => k.startsWith(`${dir}/`)).map((k) => ({ path: k.slice(dir.length + 1), type: 'blob', sha: `${name}:${k}`, size: 1 }))
      return new Response(JSON.stringify({ tree }), { status: tree.length ? 200 : 404 })
    }
    if (path.startsWith('git/blobs/')) return new Response(r[decodeURIComponent(path).split(':')[1]] ?? '', { status: 200 })
    const f = path.replace('contents/', '')
    if (init?.method === 'PUT') { r[f] = 'mới'; return new Response('{}') }
    return f in r ? new Response(r[f]) : new Response('{}', { status: 404 })
  })
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => `blob:${calls.at(-1)}`, revokeObjectURL: () => {} }))
  vi.stubGlobal('FileReader', class { result = 'data:,eA=='; onload?: () => void; readAsDataURL() { this.onload!() } })
})
afterEach(() => vi.unstubAllGlobals())

test('tên kho phụ', () => expect(sideRepoName(cfg, 'covers')).toBe('thu-covers'))

test('bìa: đọc kho bìa trước, thiếu thì đọc kho dữ liệu', async () => {
  repos['thu-covers']['covers/a.jpg'] = 'x'
  repos['thu-data']['covers/b.jpg'] = 'x'
  await loadCoverUrl(cfg, 'covers/a.jpg')
  expect(calls).not.toContain('GET thu-data/contents/covers/a.jpg')
  await loadCoverUrl(cfg, 'covers/b.jpg')
  expect(calls.at(-1)).toBe('GET thu-data/contents/covers/b.jpg')
})
test('token chưa thấy kho bìa: đọc thẳng kho dữ liệu, chỉ hỏi quyền một lần, ghi thì báo rõ', async () => {
  delete repos['thu-covers']
  repos['thu-data'] = { 'covers/c.jpg': 'x', 'covers/d.jpg': 'x' }
  await loadCoverUrl(cfg, 'covers/c.jpg')
  await loadCoverUrl(cfg, 'covers/d.jpg')
  expect(calls.filter((c) => c.includes('thu-covers'))).toHaveLength(1)
  await expect(uploadCover(cfg, 'e', new Blob(['x']), 'Sách')).rejects.toThrow('thu-covers')
  expect(repos['thu-data']).not.toHaveProperty('covers/e.jpg')
  expect(await missingRepos(cfg, ['covers', 'texts'])).toEqual(['thu-covers'])
})
test('bìa mới ghi vào kho bìa', async () => {
  expect(await uploadCover(cfg, 'f', new Blob(['x']), 'Sách')).toBe('repo:covers/f.jpg')
  expect(Object.keys(repos['thu-covers'])).toEqual(['covers/f.jpg'])
})
test('chữ: gộp hai kho, bản ở kho chữ được ưu tiên', async () => {
  repos['thu-texts'] = { 'texts/a.json.gz': 'mới' }
  repos['thu-data'] = { 'texts/a.json.gz': 'cũ', 'texts/b.json.gz': 'cũ' }
  const l = await listTexts(cfg)
  expect(l.map((x) => [x.fileId, !!x.old])).toEqual([['a', false], ['b', true]])
  await loadText(cfg, l[0])
  expect(calls.at(-1)).toContain('GET thu-texts/git/blobs/')
  await loadText(cfg, l[1])
  expect(calls.at(-1)).toContain('GET thu-data/git/blobs/')
})
