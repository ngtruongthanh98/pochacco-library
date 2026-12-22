/** Trang PDF đang đọc dở của từng tệp. */
export const lastPageKey = (fileId: string) => `pochacco-library:last-page:${fileId}`

/** Đặt sẵn trang để lần mở kế tiếp vào thẳng trang đó. */
export const openAtPage = (fileId: string, page: number) => {
  try {
    localStorage.setItem(lastPageKey(fileId), String(page))
  } catch {
    /* bộ nhớ trình duyệt bị chặn: mở ở trang đầu */
  }
}
