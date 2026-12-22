/** Bảng mã ngôn ngữ dùng chung cho biểu mẫu, bộ lọc, thống kê và trang chi tiết. */
export const LANGS: readonly (readonly [code: string, label: string])[] = [
  ['vi', 'Tiếng Việt'],
  ['en', 'Tiếng Anh'],
  ['fr', 'Tiếng Pháp'],
  ['de', 'Tiếng Đức'],
  ['ru', 'Tiếng Nga'],
  ['zh', 'Tiếng Trung'],
  ['zh-Hant', 'Tiếng Trung (phồn thể), Hán văn'],
  ['pi', 'Pāli'],
  ['km', 'Tiếng Khmer'],
  ['th', 'Tiếng Thái'],
  ['lo', 'Tiếng Lào'],
  ['ja', 'Tiếng Nhật'],
  ['ko', 'Tiếng Hàn'],
  ['ar', 'Tiếng Ả Rập'],
  ['es', 'Tiếng Tây Ban Nha'],
  ['fi', 'Tiếng Phần Lan'],
  ['vi-en', 'Song ngữ Việt – Anh'],
]
/** Tra được cả mã đã bị hạ chữ thường (bộ lọc, sơ đồ quan hệ). */
export const LANG_LABEL: Record<string, string> = Object.fromEntries(LANGS.flatMap(([c, l]) => [[c, l], [c.toLowerCase(), l]]))
