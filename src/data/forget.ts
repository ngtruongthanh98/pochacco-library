// Đăng xuất: xóa các lượt tìm và gợi ý còn lưu trên máy (đề tài đang tìm, tác giả đã tra).
// Giữ lại cỡ chữ, cách sắp xếp, tiến độ Học Phật và những gì chỉ có trên máy này.
const PRIVATE = ['pochacco-library:topic-finder', 'pochacco-library:suggest:', 'pochacco-library:wiki:', 'pochacco-library:wiki-q:']
export const forgetQueries = () => {
  for (const store of [() => sessionStorage, () => localStorage])
    try {
      const s = store()
      for (const k of Object.keys(s)) if (PRIVATE.some((p) => k.startsWith(p))) s.removeItem(k)
    } catch {
      /* bộ nhớ trình duyệt bị chặn */
    }
}
