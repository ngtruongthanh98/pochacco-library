// Dữ liệu của các chuyên trang. Phần chữ là tóm tắt tự soạn; năm và tên bài Wikipedia được kiểm bằng tools/kiem_kien_thuc.py.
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
  /** Chỗ đọc trong tác phẩm gốc */
  src?: SourceRef[]
  /** Tài liệu nên có mà thư viện có thể còn thiếu: [nhan đề, tác giả và năm, vì sao cần]. Có rồi thì tự ẩn. */
  need?: [string, string, string][]
  /** Tự kiểm tra: [câu hỏi, đáp án] */
  ask?: [string, string]
}
/** [tập, chỗ trong tác phẩm, trang theo sách in, trang của tệp PDF]; tập: 'M23' là Mác - Ăngghen Toàn tập, tập 23; 'M25 I' là tập 25, phần I; 'L27' là Lênin Toàn tập, tập 27 */
export type SourceRef = [string, string, string, number]
/** [từ, đến, quan hệ] */
export type KnowledgeLink = [string, string, string]
export type Thread = { id: string; name: string; intro: string; steps: [string, string][] }
export type Knowledge = {
  key: 'triet-hoc' | 'lich-su' | 'van-hoa' | 'mac-lenin' | 'dat-nam-bo' | 'dia-ly-viet-nam' | 'dia-ly-the-gioi' | 'chinh-tri' | 'ai-cong-nghe' | 'lao-dong-ngon-ngu' | 'my-hoc' | 'van-hoc' | 'ho-chi-minh-va-dang' | 'kinh-te-hoc' | 'tu-tuong-phuong-dong' | 'ton-giao' | 'ngon-ngu-dich-thuat' | 'phuong-phap-nghien-cuu'
  title: string
  /** Tên ngắn cho nút chuyển trang */
  short?: string
  intro: string
  /** Nhóm phân loại trong thư viện */
  group: string
  /** Nhóm phân loại khác cũng tìm sách, ngoài các nhóm chung */
  also?: string[]
  /** Bảng so các lập trường: mỗi hàng là [mã mục, từng ô theo `heads`] */
  stances?: { title?: string; first?: string; intro: string; heads: string[]; rows: string[][] }
  lanes: { id: string; name: string; tone: number; /** Tìm sách nền khi một mục có ít sách riêng */ words: string[] }[]
  /** Các mốc chia trục thời gian; để trống thì sơ đồ xếp theo mảng. khoảng giữa hai mốc rộng bằng nhau để thời cận hiện đại không bị dồn */
  ticks: number[]
  items: KnowledgeItem[]
  links: KnowledgeLink[]
  /** Chuỗi khái niệm chính, hiện trên đầu sơ đồ */
  spines?: { name: string; ids: string[] }[]
  threads: Thread[]
}
