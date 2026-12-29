import { beforeEach, describe, expect, it, vi } from 'vitest'
import { passwordProblem } from '../auth/accounts'
import { ITERATIONS, seal, unseal } from '../auth/crypto'
import { clearConfig, IDLE_DAYS, isRemembered, loadConfig, saveConfig } from '../data/githubStore'
import { forgetQueries } from '../data/forget'
import { CSP } from '../../vite.config'

const memory = () => {
  const m = new Map<string, string>()
  const api = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, String(v)), removeItem: (k: string) => void m.delete(k) }
  return new Proxy(api, { ownKeys: () => [...m.keys()], getOwnPropertyDescriptor: (_, k) => (m.has(String(k)) ? { enumerable: true, configurable: true, value: m.get(String(k)) } : undefined) }) as unknown as Storage
}
beforeEach(() => {
  vi.stubGlobal('localStorage', memory())
  vi.stubGlobal('sessionStorage', memory())
})
const cfg = { owner: 'a', repo: 'b', token: 't' }
const DAY = 86_400_000

describe('chính sách nội dung', () => {
  const rule = (name: string) => CSP.split('; ').find((x) => x.startsWith(`${name} `))!
  it('không cho mã lạ chạy: sách EPUB chạy cùng quyền với trang', () => {
    const s = rule('script-src').split(' ').slice(1)
    for (const bad of ["'unsafe-inline'", "'unsafe-eval'", 'blob:', 'data:', 'https:', '*']) expect(s).not.toContain(bad)
    expect(rule('object-src')).toBe("object-src 'none'")
  })
  it('chỉ gửi dữ liệu tới các dịch vụ đã biết', () => {
    const s = rule('connect-src').split(' ')
    expect(s).not.toContain('https:')
    expect(s).not.toContain('*')
  })
})

describe('mật khẩu', () => {
  it.each([['ngan123'], ['123456789012345'], ['aaaaaaaaaaaaaa'], ['Pochacco-2026-abc'], ['toi-la-truong-nha']])('từ chối %s', (p) => expect(passwordProblem(p, 'truong')).toBeTruthy())
  it('nhận cụm từ dài', () => expect(passwordProblem('ghế mây sông lạnh 7 đèn', 'truong')).toBeNull())
  it('tài khoản mới dùng số vòng cao, tài khoản cũ vẫn mở được', async () => {
    const s = await seal(cfg, 'mk', 'x')
    expect(s.iterations).toBe(ITERATIONS)
    expect(await unseal(s, 'mk', 'x')).toEqual(cfg)
    await expect(unseal(s, 'mk', 'y')).rejects.toThrow()
  }, 20_000)
})

describe('phiên đã ghi nhớ', () => {
  it('còn dùng thì giữ, bỏ lâu thì phải đăng nhập lại', () => {
    saveConfig(cfg, true, 0 + DAY)
    expect(loadConfig(20 * DAY)).toEqual(cfg)
    expect(loadConfig(45 * DAY)).toEqual(cfg)
    expect(loadConfig((45 + IDLE_DAYS + 1) * DAY)).toBeNull()
    expect(isRemembered()).toBe(false)
  })
  it('phiên của bản cũ chưa có mốc thời gian vẫn vào được', () => {
    localStorage.setItem('pochacco-library:session', JSON.stringify(cfg))
    expect(loadConfig(5 * DAY)).toEqual(cfg)
    clearConfig()
    expect(loadConfig()).toBeNull()
  })
})

it('đăng xuất xóa đề tài và tác giả đã tra, giữ tùy chọn hiển thị', () => {
  localStorage.setItem('pochacco-library:suggest:x', '1')
  localStorage.setItem('pochacco-library:hoc-phat:size', '2')
  sessionStorage.setItem('pochacco-library:topic-finder', '{}')
  forgetQueries()
  expect(localStorage.getItem('pochacco-library:suggest:x')).toBeNull()
  expect(sessionStorage.getItem('pochacco-library:topic-finder')).toBeNull()
  expect(localStorage.getItem('pochacco-library:hoc-phat:size')).toBe('2')
})
