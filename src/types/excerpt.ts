export const EXCERPT_ROLES = [
  { key: 'dinh-nghia', label: 'Định nghĩa' },
  { key: 'luan-diem', label: 'Luận điểm' },
  { key: 'dan-chung', label: 'Dẫn chứng, số liệu' },
  { key: 'phan-bien', label: 'Ý kiến trái chiều' },
  { key: 'phuong-phap', label: 'Phương pháp' },
] as const
export type ExcerptRole = (typeof EXCERPT_ROLES)[number]['key']
export const roleLabel = (r: ExcerptRole) => EXCERPT_ROLES.find((x) => x.key === r)?.label ?? r

/** Trích dẫn trực tiếp từ một cuốn sách, kèm số trang để dẫn nguồn khi viết nghiên cứu. */
export type Excerpt = {
  id: string
  bookId: string
  /** Nguyên văn đoạn trích */
  text: string
  /** Trang: "45", "45-46", "xii"… */
  page?: string
  /** Số trang theo bản nào: sách giấy (mặc định) hay số trang trong tệp PDF/ebook */
  pageSource?: 'print' | 'ebook'
  /** Chủ đề để gom các trích dẫn của nhiều sách lại với nhau */
  topics?: string[]
  /** Ghi chú, bình luận của bạn */
  note?: string
  /** Vai trò của đoạn này trong lập luận */
  role?: ExcerptRole
  /** Các bài viết dùng trích dẫn này: id danh mục trong config/reflists.json */
  papers?: string[]
  /** Chỗ lấy trích dẫn, để mở lại đúng trang */
  source?: { scan: string } | { fileId: string; pdf: number }
  /** Lần đối chiếu gần nhất. text: khớp chữ với bản có trong kho; me: người dùng đã nhìn bản gốc. Sửa chữ hoặc số trang thì bỏ. */
  check?: { by: 'text' | 'me'; at: string }
  createdAt: string
  updatedAt: string
}
