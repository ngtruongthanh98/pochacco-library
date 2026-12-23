import { googleToken, withAccount } from './googleAuth'
import { API, contentJson, headers, utf8ToB64, type StoreConfig } from './githubStore'

/** Đọc một tệp cấu hình JSON trong repo dữ liệu (config/<name>.json). Chưa có thì trả null. */
export async function readConfigFile<T>(cfg: StoreConfig, name: string): Promise<{ sha: string; data: T } | null> {
  const ref = cfg.branch ?? 'main'
  const res = await fetch(`${API}/repos/${cfg.owner}/${cfg.repo}/contents/config/${name}.json?ref=${ref}`, {
    headers: headers(cfg),
    cache: 'no-store',
  })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`Không đọc được config/${name}.json (HTTP ${res.status})`)
  const sha = ((await res.clone().json()) as { sha: string }).sha
  return { sha, data: await contentJson<T>(cfg, `config/${name}.json`, ref, res) }
}

/** Tệp cấu hình đã đổi ở nơi khác kể từ lần đọc gần nhất. */
export class ConfigConflict extends Error {}

export async function writeConfigFile(cfg: StoreConfig, name: string, data: unknown, sha: string | null, message: string): Promise<string> {
  const ref = cfg.branch ?? 'main'
  const res = await fetch(`${API}/repos/${cfg.owner}/${cfg.repo}/contents/config/${name}.json`, {
    method: 'PUT',
    headers: { ...headers(cfg), 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, branch: ref, content: utf8ToB64(JSON.stringify(data, null, 2) + '\n'), ...(sha ? { sha } : {}) }),
  })
  if (res.status === 409 || res.status === 422) throw new ConfigConflict('Tệp cấu hình vừa được thay đổi ở nơi khác. Tải lại trang rồi thử lại.')
  if (res.status === 403 || res.status === 404) throw new Error('Token không có quyền ghi vào repo dữ liệu.')
  if (!res.ok) throw new Error(`Không lưu được cấu hình (HTTP ${res.status})`)
  return ((await res.json()) as { content: { sha: string } }).content.sha
}

/** googleClientId: mã ứng dụng (công khai) để đăng nhập Google khi tải sách */
export type ReaderConfig = { driveApiKey?: string; googleClientId?: string }

/** Địa chỉ tải nội dung tệp Drive qua API (hỗ trợ CORS và tải từng đoạn). Tệp phải chia sẻ "Bất kỳ ai có đường liên kết". */
export const driveMediaUrl = (fileId: string, key: string) =>
  `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true&key=${encodeURIComponent(key)}`

/** Tệp Drive cũ có khóa tài nguyên: Drive API chỉ cho đọc khi gửi kèm khóa này trong header. */
export const driveHeaders = (fileId: string, resourceKey?: string): Record<string, string> =>
  resourceKey ? { 'X-Goog-Drive-Resource-Keys': `${fileId}/${resourceKey}` } : {}

/** Kiểm tra khóa: đọc tên và dung lượng một tệp. */
export async function testDriveKey(key: string, fileId: string): Promise<{ name: string; size?: number }> {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?fields=name,size&supportsAllDrives=true&key=${encodeURIComponent(key)}`,
  )
  if (!res.ok) throw new Error(await driveErrorText(res))
  const j = (await res.json()) as { name: string; size?: string }
  return { name: j.name, size: j.size ? Number(j.size) : undefined }
}

export async function driveErrorText(res: Response): Promise<string> {
  let reason = ''
  try {
    const j = (await res.json()) as { error?: { message?: string; errors?: { reason?: string }[] } }
    reason = j.error?.errors?.[0]?.reason ?? j.error?.message ?? ''
  } catch {
    /* bỏ qua */
  }
  if (res.status === 404 || reason === 'notFound')
    return 'Google Drive không cho đọc tệp này. Hãy chia sẻ tệp ở chế độ "Bất kỳ ai có đường liên kết" (Người xem).'
  if (/keyInvalid|API key not valid/i.test(reason) || res.status === 400) return 'Khóa API không hợp lệ.'
  if (/accessNotConfigured|SERVICE_DISABLED/i.test(reason)) return 'Khóa API chưa được bật Google Drive API trong Google Cloud.'
  if (/referer|Referer|API_KEY_HTTP_REFERRER_BLOCKED/i.test(reason)) return 'Khóa API đang chặn trang này. Thêm địa chỉ trang web vào danh sách Website restrictions của khóa.'
  if (res.status === 403) return `Google Drive từ chối truy cập (${reason || 'HTTP 403'}).`
  return `Lỗi Google Drive (HTTP ${res.status}${reason ? `: ${reason}` : ''}).`
}

export type DriveMeta = { name: string; mimeType: string; size?: number }

/** Tên, kiểu và dung lượng thật của tệp trên Drive (để chọn đúng trình đọc dù định dạng khai báo sai). */
export async function driveFileMeta(fileId: string, key: string, resourceKey?: string): Promise<DriveMeta> {
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?fields=name,mimeType,size&supportsAllDrives=true&key=${encodeURIComponent(key)}`
  const head = driveHeaders(fileId, resourceKey)
  // Đã đăng nhập Google thì hỏi bằng tài khoản trước: xem được cả tệp chưa chia sẻ công khai.
  const mine = googleToken()
  const asMe = mine ? withAccount(url, head, mine) : null
  const own = asMe ? await fetch(asMe.url, { headers: asMe.headers }).catch(() => null) : null
  const res = own?.ok ? own : await fetch(url, { headers: head })
  if (!res.ok) throw new Error(await driveErrorText(res))
  const j = (await res.json()) as { name: string; mimeType: string; size?: string }
  return { name: j.name, mimeType: j.mimeType, size: j.size ? Number(j.size) : undefined }
}

export const GDOC_MIME = 'application/vnd.google-apps.document'
const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

/** Loại văn bản mà trình đọc văn bản của ứng dụng mở được. */
export type DocKind = 'gdoc' | 'docx' | 'html' | 'text'
export function docKind(meta: DriveMeta): DocKind | null {
  const n = meta.name.toLowerCase()
  if (meta.mimeType === GDOC_MIME) return 'gdoc'
  if (meta.mimeType === DOCX_MIME || n.endsWith('.docx')) return 'docx'
  if (meta.mimeType === 'text/html' || /\.html?$/.test(n)) return 'html'
  if (meta.mimeType === 'text/plain' || meta.mimeType === 'text/markdown' || /\.(txt|md)$/.test(n)) return 'text'
  return null
}

/** Trình đọc phù hợp: pdf (PDF.js), book (EPUB, MOBI, AZW, AZW3, PRC, FB2, CBZ), doc (Google Docs, DOCX, HTML, TXT) hoặc null (để Drive xem). */
export function readerKind(meta: DriveMeta): 'pdf' | 'book' | 'doc' | null {
  const n = meta.name.toLowerCase()
  if (meta.mimeType === 'application/pdf' || n.endsWith('.pdf')) return 'pdf'
  if (/\.(epub|mobi|azw3?|prc|kf8|fb2|fbz|cbz)$/.test(n)) return 'book'
  if (/epub|mobipocket|kindle|fictionbook|x-cbz/.test(meta.mimeType)) return 'book'
  if (docKind(meta)) return 'doc'
  return null
}

/** Xuất Google Docs thành HTML qua Drive API (tệp phải chia sẻ "Bất kỳ ai có đường liên kết"). */
export const driveExportUrl = (fileId: string, key: string, mime = 'text/html') =>
  `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/export?mimeType=${encodeURIComponent(mime)}&key=${encodeURIComponent(key)}`
