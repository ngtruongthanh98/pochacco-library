// Trạng thái trang tìm sách theo đề tài, giữ trong phiên để mở một cuốn rồi quay lại không mất.
import type { RefList } from './refLists'

const STATE_KEY = 'pochacco-library:topic-finder'
export type Saved = { text: string; ran: string; off: string[]; extra: string[]; picked: string[]; target: string; only: Only }
export type Only = 'all' | 'print' | 'ebook'
const EMPTY: Saved = { text: '', ran: '', off: [], extra: [], picked: [], target: 'moi', only: 'all' }
export const loadState = (): Saved => {
  try {
    return { ...EMPTY, ...JSON.parse(sessionStorage.getItem(STATE_KEY) ?? '{}') }
  } catch {
    return EMPTY
  }
}
/** Mở trang này từ một danh mục: điền sẵn tên bài và nơi nhận sách. */
export const prepareTopicFinder = (list?: RefList) => {
  if (!list) return
  const cur = loadState()
  // Quay lại đúng danh mục đang làm dở thì giữ nguyên đề tài và các cuốn đã chọn.
  if (cur.target === list.id && cur.ran) return
  saveState({ ...EMPTY, text: list.name, target: list.id })
}

export const saveState = (s: Saved) => {
  try {
    sessionStorage.setItem(STATE_KEY, JSON.stringify(s))
  } catch {
    /* bỏ qua */
  }
}
