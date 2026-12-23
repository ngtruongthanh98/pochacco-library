import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { driveMediaUrl } from '../data/configStore'
import { driveFetch, recentlyBlocked } from '../data/driveFetch'

const url = driveMediaUrl('abc', 'k')
beforeEach(() => {
  const m = new Map<string, string>()
  vi.stubGlobal('sessionStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => m.set(k, v), removeItem: (k: string) => m.delete(k) })
})
afterEach(() => vi.unstubAllGlobals())
const net = (media: boolean, meta: boolean) =>
  vi.stubGlobal('fetch', vi.fn(async (u: string) => {
    if (u.includes('alt=media') ? media : meta) return new Response('{}')
    throw new TypeError('Failed to fetch')
  }))

test('tải bị chặn nhưng vẫn hỏi được thông tin tệp: Google đang chặn, không phải mất mạng', async () => {
  net(false, true)
  await expect(driveFetch(url)).rejects.toMatchObject({ name: 'DriveBlocked' })
  expect(recentlyBlocked()).toBe(true)
  expect(recentlyBlocked(Date.now() + 11 * 60_000)).toBe(false)
  net(true, true)
  expect((await driveFetch(url)).ok).toBe(true)
  expect(recentlyBlocked()).toBe(false)
})
test('mất mạng thật thì báo mất mạng', async () => {
  net(false, false)
  await expect(driveFetch(url)).rejects.toMatchObject({ name: 'DriveOffline' })
  expect(recentlyBlocked()).toBe(false)
})
