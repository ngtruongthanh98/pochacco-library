const LABELS: Record<string, string> = {
  type: 'loại tài liệu', title: 'nhan đề', subtitle: 'phụ đề', originalTitle: 'nhan đề gốc', authors: 'tác giả', translators: 'dịch giả',
  editors: 'chủ biên', publisher: 'nhà xuất bản', partner: 'đơn vị liên kết', place: 'nơi xuất bản', year: 'năm', edition: 'lần in',
  pages: 'số trang', sizeCm: 'khổ sách', language: 'ngôn ngữ', isbn13: 'ISBN', isbn10: 'ISBN', categories: 'danh mục', subjects: 'chủ đề',
  tags: 'nhãn', series: 'tùng thư', seriesNo: 'số trong tùng thư', holdings: 'bản giấy, bản điện tử', status: 'trạng thái', loan: 'cho mượn',
  acquired: 'thông tin mua', coverPrice: 'giá bìa', description: 'mô tả', notes: 'ghi chú', cover: 'ảnh bìa', workKey: 'liên kết ấn bản',
}
export const bookFieldLabel = (k: string) => LABELS[k] ?? k
