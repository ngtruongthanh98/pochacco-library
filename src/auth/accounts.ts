import type { StoreConfig } from '../data/githubStore'
import { seal, unseal, type Sealed } from './crypto'

export type AccountFile = { version: 1; accounts: Record<string, Sealed> }

const ACCOUNTS_URL = `${import.meta.env.BASE_URL}accounts.json`

export const normalizeUsername = (u: string) => u.trim().toLowerCase()

export const isValidUsername = (u: string) => /^[a-z0-9][a-z0-9._-]{2,31}$/.test(normalizeUsername(u))

export const MIN_PASSWORD = 12
/**
 * Lý do mật khẩu chưa đủ mạnh, hoặc null. accounts.json nằm công khai nên ai cũng tải về thử mật khẩu
 * bao nhiêu lần tùy thích; chỉ có độ dài và độ khó đoán mới chặn được.
 */
export const passwordProblem = (password: string, username = ''): string | null => {
  const p = password.toLowerCase()
  if (password.length < MIN_PASSWORD) return `Mật khẩu cần ít nhất ${MIN_PASSWORD} ký tự. Gợi ý: ghép bốn, năm từ không liên quan với nhau.`
  const name = normalizeUsername(username)
  if ((name.length >= 3 && p.includes(name)) || /pochacco|password|matkhau|thuvien|library/.test(p.replace(/[^a-z]/g, '')))
    return 'Mật khẩu không nên chứa tên đăng nhập, tên ứng dụng hay từ dễ đoán.'
  if (new Set(p).size < 7 || /^\d+$/.test(p)) return 'Mật khẩu này dễ đoán: hãy dùng nhiều ký tự khác nhau, không chỉ toàn số.'
  return null
}

export const loadAccounts = async (): Promise<AccountFile> => {
  try {
    const res = await fetch(ACCOUNTS_URL, { cache: 'no-store' })
    if (!res.ok) return { version: 1, accounts: {} }
    return (await res.json()) as AccountFile
  } catch {
    return { version: 1, accounts: {} }
  }
}

export class LoginError extends Error {}

export const login = async (username: string, password: string): Promise<StoreConfig> => {
  const name = normalizeUsername(username)
  const file = await loadAccounts()
  const sealed = file.accounts[name]
  // Cùng một thông báo cho "không có tài khoản" và "sai mật khẩu".
  if (!sealed) throw new LoginError('Sai tên đăng nhập hoặc mật khẩu.')
  try {
    return await unseal<StoreConfig>(sealed, password, `pochacco-library:${name}`)
  } catch {
    throw new LoginError('Sai tên đăng nhập hoặc mật khẩu.')
  }
}

/** Tạo (hoặc thay) một tài khoản, trả về toàn bộ tệp accounts.json mới để đưa lên repo. */
export const buildAccountFile = async (
  username: string,
  password: string,
  cfg: StoreConfig,
): Promise<AccountFile> => {
  const name = normalizeUsername(username)
  const file = await loadAccounts()
  const sealed = await seal(cfg, password, `pochacco-library:${name}`)
  return { version: 1, accounts: { ...file.accounts, [name]: sealed } }
}
