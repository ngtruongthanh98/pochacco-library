import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { driveMediaUrl } from '../data/configStore'
import { driveFetch } from '../data/driveFetch'
import { googleSignIn, googleToken, SCOPE, setToken } from '../data/googleAuth'

const url = driveMediaUrl('abc', 'k')
const calls: { url: string; auth?: string; range?: string }[] = []
let reply: (auth: boolean) => Response = () => new Response('ok')
beforeEach(() => {
  const m = new Map<string, string>()
  vi.stubGlobal('sessionStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => m.set(k, v), removeItem: (k: string) => m.delete(k) })
  calls.length = 0
  reply = () => new Response('ok')
  vi.stubGlobal('fetch', async (u: string, init: RequestInit = {}) => {
    const h = (init.headers ?? {}) as Record<string, string>
    calls.push({ url: u, auth: h.Authorization, range: h.Range })
    return reply(!!h.Authorization)
  })
  setToken(null)
})
afterEach(() => {
  setToken(null)
  vi.unstubAllGlobals()
})
const later = () => Date.now() + 3600_000

test('có đăng nhập: gửi mã, bỏ khóa API, giữ đoạn cần tải', async () => {
  setToken({ value: 'T', until: later() })
  await driveFetch(url, { headers: { Range: 'bytes=0-1' } })
  expect(calls).toHaveLength(1)
  expect(calls[0]).toMatchObject({ auth: 'Bearer T', range: 'bytes=0-1' })
  expect(calls[0].url).not.toContain('key=')
  expect(calls[0].url).toContain('alt=media')
})
test('mã hết hạn: quên mã, quay về khóa API', async () => {
  setToken({ value: 'T', until: later() })
  reply = (auth) => new Response('{}', { status: auth ? 401 : 200 })
  expect((await driveFetch(url)).ok).toBe(true)
  expect(calls.map((c) => !!c.auth)).toEqual([true, false])
  expect(calls[1].url).toContain('key=k')
  expect(googleToken()).toBeNull()
})
test('tài khoản không được xem tệp: thử khóa API, vẫn giữ đăng nhập', async () => {
  setToken({ value: 'T', until: later() })
  reply = (auth) => new Response('{}', { status: auth ? 404 : 200 })
  expect((await driveFetch(url)).ok).toBe(true)
  expect(googleToken()).toBe('T')
})
test('sắp hết hạn thì không dùng', () => {
  setToken({ value: 'T', until: Date.now() + 30_000 })
  expect(googleToken()).toBeNull()
})
const fake = (r: object | null, err?: string) =>
  vi.stubGlobal('google', { accounts: { oauth2: { initTokenClient: (o: { callback: (x: object) => void; error_callback: (x: object) => void }) => ({ requestAccessToken: () => (r ? o.callback(r) : o.error_callback({ type: err })) }) } } })
test('đăng nhập: thành công, từ chối, không tích quyền, chặn cửa sổ', async () => {
  fake({ access_token: 'A', expires_in: 3599, scope: SCOPE })
  await googleSignIn('id')
  expect(googleToken()).toBe('A')
  setToken(null)
  fake({ error: 'access_denied' })
  await expect(googleSignIn('id')).rejects.toThrow('chưa cho phép')
  fake({ access_token: 'A', expires_in: 3599, scope: 'openid' })
  await expect(googleSignIn('id')).rejects.toThrow('chưa tích')
  fake(null, 'popup_failed_to_open')
  await expect(googleSignIn('id')).rejects.toThrow('cửa sổ')
  expect(googleToken()).toBeNull()
})
