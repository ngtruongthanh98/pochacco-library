// Dữ liệu của hai chuyên trang Triết học và Lịch sử. Phần chữ là tóm tắt tự soạn; năm và tên bài Wikipedia được kiểm bằng tools/kiem_kien_thuc.py.
export type KnowledgeItem = {
  id: string
  name: string
  /** Dòng trên sơ đồ */
  lane: string
  /** Năm; số âm là trước Công nguyên. Chuyên trang không xếp theo thời gian thì ghi 0 và dùng `when` */
  from: number
  to?: number
  /** Năm chỉ là ước lượng */
  ca?: boolean
  /** Thời điểm viết bằng chữ, vd "rằm tháng 10 âm lịch" */
  when?: string
  /** Mục liên quan ở chuyên trang khác: "lich-su/champa" */
  see?: string[]
  /** Một câu: vì sao đáng biết */
  line: string
  /** Ý chính: [thuật ngữ, giải thích] */
  ideas?: [string, string][]
  /** Nguyên nhân, diễn biến, kết quả */
  why?: string[]
  how?: string[]
  then?: string[]
  /** Tác phẩm nên biết, viết như trên bìa sách tiếng Việt */
  works?: string[]
  /** Cách tìm trong thư viện: tên người (tác giả hoặc được nhắc tới), cụm từ trong nhan đề hay chủ đề */
  people?: string[]
  words?: string[]
  /** Tên bài Wikipedia tiếng Việt, hoặc "en:…"; trống là không có bài riêng */
  wiki: string
  /** Tự kiểm tra: [câu hỏi, đáp án] */
  ask?: [string, string]
}
/** [từ, đến, quan hệ] */
export type KnowledgeLink = [string, string, string]
export type Thread = { id: string; name: string; intro: string; steps: [string, string][] }
export type Knowledge = {
  key: 'triet-hoc' | 'lich-su' | 'van-hoa'
  title: string
  intro: string
  /** Nhóm phân loại trong thư viện */
  group: string
  lanes: { id: string; name: string; tone: number; /** Tìm sách nền khi một mục có ít sách riêng */ words: string[] }[]
  /** Các mốc chia trục thời gian; để trống thì sơ đồ xếp theo mảng. khoảng giữa hai mốc rộng bằng nhau để thời cận hiện đại không bị dồn */
  ticks: number[]
  items: KnowledgeItem[]
  links: KnowledgeLink[]
  threads: Thread[]
}
