// Đăng nhập Google để tải sách bằng tài khoản của người dùng thay vì ẩn danh (ẩn danh dễ bị Google chặn khi tải nhiều).
// Chỉ xin quyền xem Drive. Mã truy cập sống khoảng một giờ, giữ trong tab này, không ghi vào kho dữ liệu.
import { useSyncExternalStore } from 'react'

export const SCOPE = 'https://www.googleapis.com/auth/drive.readonly'
const KEY = 'pochacco-library:google-token'
const SRC = 'https://accounts.google.com/gsi/client'
/** Coi như hết hạn sớm một phút, để không hết giữa lúc đang tải. */
const EARLY = 60_000

type Token = { value: string; until: number }
type TokenReply = { access_token?: string; expires_in?: number | string; scope?: string; error?: string; error_description?: string }
type Gis = {
  initTokenClient: (o: { client_id: string; scope: string; callback: (r: TokenReply) => void; error_callback: (e: { type?: string }) => void }) => { requestAccessToken: (o?: { prompt?: string }) => void }
}
const gis = () => (globalThis as { google?: { accounts?: { oauth2?: Gis } } }).google?.accounts?.oauth2

let token: Token | null | undefined
let timer = 0
const subs = new Set<() => void>()

const read = (): Token | null => {
  if (token === undefined) {
    try {
      const t = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Token | null
      token = t && typeof t.value === 'string' && t.until > 0 ? t : null
    } catch {
      token = null
    }
    if (token) arm(token)
  }
  return token
}
const arm = (t: Token) => {
  globalThis.clearTimeout(timer)
  timer = globalThis.setTimeout(() => subs.forEach((f) => f()), Math.max(0, t.until - Date.now() - EARLY) + 50) as unknown as number
}
export const setToken = (t: Token | null) => {
  token = t
  globalThis.clearTimeout(timer)
  try {
    if (t) sessionStorage.setItem(KEY, JSON.stringify(t))
    else sessionStorage.removeItem(KEY)
  } catch {
    /* chỉ giữ trong bộ nhớ */
  }
  if (t) arm(t)
  subs.forEach((f) => f())
}
/** Mã truy cập còn dùng được, hoặc null. */
export const googleToken = (now = Date.now()): string | null => {
  const t = read()
  return t && t.until - EARLY > now ? t.value : null
}
export const googleSignOut = () => setToken(null)

/** Địa chỉ và header khi gọi bằng tài khoản. Bỏ khóa API: Google từ chối khi khóa và mã thuộc hai dự án khác nhau. */
export function withAccount(url: string, headers: Record<string, string>, value: string) {
  const u = new URL(url)
  u.searchParams.delete('key')
  return { url: u.toString(), headers: { ...headers, Authorization: `Bearer ${value}` } }
}

let loading: Promise<void> | null = null
/** Tải thư viện đăng nhập trước khi bấm, để cửa sổ Google không bị trình duyệt chặn. */
export function loadGoogle(): Promise<void> {
  if (gis()) return Promise.resolve()
  loading ??= new Promise<void>((ok, fail) => {
    const s = document.createElement('script')
    s.src = SRC
    s.async = true
    s.onload = () => ok()
    s.onerror = () => {
      loading = null
      s.remove()
      fail(new Error('Không tải được phần đăng nhập của Google. Kiểm tra mạng hoặc tiện ích chặn quảng cáo rồi thử lại.'))
    }
    document.head.append(s)
  })
  return loading
}

export async function googleSignIn(clientId: string): Promise<void> {
  // Đã tải sẵn thì mở cửa sổ ngay trong lượt bấm; chờ thêm một nhịp là Safari chặn.
  if (!gis()) await loadGoogle()
  const lib = gis()
  if (!lib) throw new Error('Phần đăng nhập của Google chưa sẵn sàng, bạn thử lại.')
  const r = await new Promise<TokenReply>((ok, fail) => {
    lib
      .initTokenClient({
        client_id: clientId,
        scope: SCOPE,
        callback: ok,
        error_callback: (e) =>
          fail(
            new Error(
              e.type === 'popup_failed_to_open'
                ? 'Trình duyệt đã chặn cửa sổ đăng nhập. Hãy cho phép cửa sổ bật lên của trang này rồi thử lại.'
                : e.type === 'popup_closed'
                  ? 'Cửa sổ đăng nhập đã đóng trước khi xong.'
                  : 'Không đăng nhập được với Google, bạn thử lại.',
            ),
          ),
      })
      .requestAccessToken({ prompt: '' })
  })
  if (r.error || !r.access_token) throw new Error(r.error === 'access_denied' ? 'Bạn chưa cho phép ứng dụng xem Drive.' : `Google không cho đăng nhập (${r.error ?? 'không rõ lý do'}).`)
  if (r.scope && !r.scope.split(' ').includes(SCOPE)) throw new Error('Bạn đã đăng nhập nhưng chưa tích ô cho phép xem tệp trên Drive. Hãy thử lại và tích ô đó.')
  setToken({ value: r.access_token, until: Date.now() + Number(r.expires_in ?? 3600) * 1000 })
}

/** Đang đăng nhập tới lúc nào (mili giây), hoặc null. */
export function useGoogle(): number | null {
  return useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => void subs.delete(f)
    },
    () => (googleToken() ? read()!.until : null),
  )
}
