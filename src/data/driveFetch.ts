// Tải nội dung tệp Drive. Khi một mạng tải nhiều, Google chặn tạm và trả trang "We're sorry" thiếu header CORS:
// trình duyệt chỉ báo "Failed to fetch", giống hệt mất mạng. Phân biệt bằng cách hỏi thử thông tin tệp, thứ không bị chặn.
import { googleToken, setToken, withAccount } from './googleAuth'

export class DriveBlocked extends Error {
  constructor() {
    super('Google đang tạm chặn tải tệp từ mạng này vì có quá nhiều lượt tải. Tệp không hỏng; thường tự hết sau một thời gian, hoặc thử bằng mạng khác.')
    this.name = 'DriveBlocked'
  }
}
export class DriveOffline extends Error {
  constructor() {
    super('Không kết nối được tới Google Drive. Kiểm tra mạng rồi thử lại.')
    this.name = 'DriveOffline'
  }
}

const KEY = 'pochacco-library:drive-blocked'
const WAIT = 10 * 60_000
/** Vừa bị chặn trong ít phút gần đây: đừng gọi thêm, kẻo bị chặn lâu hơn. */
export const recentlyBlocked = (now = Date.now()) => {
  try {
    const at = Number(sessionStorage.getItem(KEY))
    return at > 0 && now - at < WAIT
  } catch {
    return false
  }
}
export const setBlocked = (on: boolean) => {
  try {
    if (on) sessionStorage.setItem(KEY, String(Date.now()))
    else sessionStorage.removeItem(KEY)
  } catch {
    /* bỏ qua */
  }
}

/** Lỗi mạng khi tải `url`: do bị chặn hay do mất mạng thật? */
export async function explainDriveFailure(url: string, headers: Record<string, string> = {}): Promise<DriveBlocked | DriveOffline> {
  const u = new URL(url)
  const q = new URLSearchParams({ fields: 'id', supportsAllDrives: 'true', key: u.searchParams.get('key') ?? '' })
  try {
    const res = await fetch(`${u.origin}${u.pathname.replace(/\/export$/, '')}?${q}`, { headers, cache: 'no-store' })
    if (res.ok) {
      setBlocked(true)
      return new DriveBlocked()
    }
  } catch {
    /* mất mạng */
  }
  return new DriveOffline()
}

export async function driveFetch(url: string, init: { headers?: Record<string, string>; cache?: RequestCache } = {}): Promise<Response> {
  // Đã đăng nhập Google: tải bằng tài khoản. Không được thì thử lại bằng khóa API như cũ.
  const mine = googleToken()
  if (mine) {
    try {
      const res = await fetch(withAccount(url, {}, mine).url, { ...init, headers: withAccount(url, init.headers ?? {}, mine).headers })
      if (res.ok) {
        setBlocked(false)
        return res
      }
      if (res.status === 401 && googleToken() === mine) setToken(null)
      await res.body?.cancel()
    } catch {
      /* bị chặn hoặc mất mạng: phần dưới sẽ phân biệt */
    }
  }
  let res: Response
  try {
    res = await fetch(url, init)
  } catch {
    const { Range: _, ...rest } = init.headers ?? {}
    throw await explainDriveFailure(url, rest)
  }
  setBlocked(false)
  return res
}
