/** Chỗ đang đọc dở của từng tệp, lưu trên máy. Mỗi trình đọc ghi theo cách riêng: số trang, mã CFI hoặc tỉ lệ cuộn. */
export type PlaceKind = 'pdf' | 'book' | 'doc'

const PREFIX: Record<PlaceKind, string> = { pdf: 'last-page', book: 'last-cfi', doc: 'doc-pos' }
export const placeKey = (kind: PlaceKind, fileId: string) => `pochacco-library:${PREFIX[kind]}:${fileId}`
export const lastPageKey = (fileId: string) => placeKey('pdf', fileId)

export const writePlace = (kind: PlaceKind, fileId: string, pos: string) => {
  try {
    localStorage.setItem(placeKey(kind, fileId), pos)
  } catch {
    /* bộ nhớ trình duyệt bị chặn: mở ở trang đầu */
  }
}

let jumped = { fileId: '', at: 0 }

/** Đặt sẵn trang để lần mở kế tiếp vào thẳng trang đó (mở để xem một câu, không phải để đọc tiếp). */
export const openAtPage = (fileId: string, page: number) => {
  jumped = { fileId, at: Date.now() }
  writePlace('pdf', fileId, String(page))
}

/** Tệp vừa được mở thẳng tới một trang chỉ định: đừng coi đó là chỗ đang đọc. */
export const openedAtPage = (fileId: string) => jumped.fileId === fileId && Date.now() - jumped.at < 5000
