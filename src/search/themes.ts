/**
 * Từ điển khái niệm cho phần tìm sách theo đề tài. `forms`: cách gọi khác của chính khái niệm (Việt, Anh).
 * `near`: khái niệm, tác phẩm nền thường đi cùng; khớp thì tính nhẹ hơn.
 * Mục bắt đầu bằng "=" so đúng chữ hoa, chữ thường ("=AI" khác "ai", "ái").
 */
export type Theme = { label: string; forms: string[]; near?: string[]; /** Khái niệm rộng hơn đã được bao gồm: có mục này thì khỏi tính riêng mục kia */ within?: string }

export const THEMES: Theme[] = [
  // Triết học Mác, kinh tế chính trị
  { label: 'Tha hóa', forms: ['tha hóa', 'vong thân', 'alienation', 'estrangement'], near: ['bản thảo kinh tế - triết học', 'bản thảo 1844', 'bản chất loài', 'species-being', 'vật hóa', 'reification', 'bái vật giáo', 'fetishism', 'hệ tư tưởng đức', 'bản chất của đạo cơ đốc', 'essence of christianity'] },
  { label: 'Lao động', forms: ['lao động', 'người lao động', 'labor', 'labour', 'work in the twentieth century'], near: ['công nhân', 'giai cấp công nhân', 'việc làm', 'phân công lao động', 'working class', 'employment', 'future of work'] },
  { label: 'Giá trị thặng dư', forms: ['giá trị thặng dư', 'surplus value'], near: ['tư bản', 'bóc lột', 'tích lũy tư bản', 'exploitation', 'grundrisse'] },
  { label: 'Chủ nghĩa tư bản', forms: ['chủ nghĩa tư bản', 'tư bản chủ nghĩa', 'tư bản hiện đại', 'capitalism', 'nhà tư bản'], near: ['tư bản', 'capital', 'chủ nghĩa đế quốc', 'tân tự do', 'neoliberalism'] },
  { label: 'Lực lượng và quan hệ sản xuất', forms: ['lực lượng sản xuất', 'quan hệ sản xuất', 'phương thức sản xuất', 'productive forces', 'mode of production'], near: ['chủ nghĩa duy vật lịch sử', 'hình thái kinh tế - xã hội', 'historical materialism'] },
  { label: 'Phép biện chứng', forms: ['phép biện chứng', 'biện chứng', 'dialectic', 'dialectics', 'dialectical'], near: ['bút ký triết học', 'chống đuy-rinh', 'khoa học lôgích', 'khoa học logic', 'mâu thuẫn'] },
  { label: 'Chủ nghĩa duy vật', forms: ['chủ nghĩa duy vật', 'duy vật biện chứng', 'duy vật lịch sử', 'materialism'], near: ['chủ nghĩa kinh nghiệm phê phán', 'hệ tư tưởng đức'] },
  { label: 'Ý thức hệ', forms: ['ý thức hệ', 'hệ tư tưởng', 'ideology'], near: ['bá quyền', 'hegemony'] },
  { label: 'Nhà nước và dân chủ', forms: ['nhà nước', 'dân chủ', 'democracy', 'democratic', 'the state'], near: ['quan liêu', 'bureaucracy', 'pháp quyền', 'khế ước xã hội', 'dân chủ cơ sở'] },
  { label: 'Phát triển kinh tế, phân phối', forms: ['tăng trưởng kinh tế', 'phát triển kinh tế', 'phân phối thu nhập', 'bất bình đẳng', 'inequality', 'economic growth'], near: ['đổi mới', 'kinh tế thị trường', 'tư bản thế kỷ 21'] },
  // Công nghệ
  { label: 'Trí tuệ nhân tạo', forms: ['trí tuệ nhân tạo', '=AI', '=A.I.', 'artificial intelligence', 'học máy', 'machine learning', 'học sâu', 'deep learning', 'chatgpt'], near: ['thuật toán', 'algorithm', 'algorithms', 'siêu trí tuệ', 'superintelligence', 'robot', 'tự động hóa', 'automation', 'dữ liệu lớn', 'big data', 'mạng nơ-ron'] },
  { label: 'AI tạo sinh, mô hình ngôn ngữ', forms: ['ai tạo sinh', 'generative ai', 'mô hình ngôn ngữ', 'language model', 'language models', 'chatgpt'], near: ['trí tuệ nhân tạo', '=AI', 'artificial intelligence', 'học sâu', 'xử lý ngôn ngữ tự nhiên', 'natural language processing'], within: 'Trí tuệ nhân tạo' },
  { label: 'Triết học công nghệ', forms: ['triết học công nghệ', 'triết học về công nghệ', 'triết học kỹ thuật', 'philosophy of technology', 'lý thuyết phê phán về công nghệ'], near: ['công nghệ và xã hội', 'technopoly', 'kỹ thuật là gì', 'question concerning technology', 'feenberg', 'ellul', 'trường phái frankfurt', 'con người một chiều'] },
  { label: 'Chuyển đổi số, dữ liệu', forms: ['chuyển đổi số', 'kinh tế số', 'xã hội số', 'kỹ thuật số', 'digital transformation', 'digital economy', 'nền tảng số', 'platform'], near: ['cách mạng công nghiệp', 'industrial revolution', 'dữ liệu lớn', 'big data', 'chủ nghĩa tư bản giám sát', 'surveillance capitalism', 'internet', 'mạng xã hội'] },
  { label: 'Tự động hóa', forms: ['tự động hóa', 'automation', 'robot'], near: ['việc làm', 'cách mạng công nghiệp', 'future of work'] },
  { label: 'Đạo đức công nghệ', forms: ['đạo đức trí tuệ nhân tạo', 'đạo đức ai', 'đạo đức công nghệ', 'ai ethics', 'ethics of artificial intelligence', 'quản trị ai', 'ai governance'], near: ['quyền riêng tư', 'privacy', 'đạo đức học', 'ethics', 'trí tuệ nhân tạo', '=AI', 'artificial intelligence'], within: 'Trí tuệ nhân tạo' },
  { label: 'Quyền riêng tư', forms: ['quyền riêng tư', 'riêng tư', 'privacy', 'dữ liệu cá nhân', 'personal data'], near: ['giám sát', 'surveillance', 'quyền con người', 'human rights'] },
  // Con người, đạo đức, mỹ học
  { label: 'Chủ thể, bản tính con người', forms: ['chủ thể', 'bản chất con người', 'bản tính con người', 'triết học con người', 'subjectivity', 'subjecthood', 'human nature', 'personhood'], near: ['chủ nghĩa nhân bản', 'chủ nghĩa nhân đạo', 'humanism', 'ý thức', 'consciousness', 'hiện tượng học'] },
  { label: 'Giải phóng con người, tự do', forms: ['giải phóng con người', 'tự do', 'emancipation', 'liberation', 'freedom'], near: ['nô lệ', 'chủ nghĩa nhân đạo', 'bàn về tự do', 'trốn thoát tự do', 'trước sự nô lệ của con người'] },
  { label: 'Sáng tạo', forms: ['sáng tạo', 'creativity', 'creative'], near: ['nghệ thuật', 'thẩm mỹ', 'art'] },
  { label: 'Mỹ học, nghệ thuật', forms: ['mỹ học', 'thẩm mỹ', 'triết học nghệ thuật', 'aesthetics', 'aesthetic', 'philosophy of art'], near: ['nghệ thuật là gì', 'phê phán năng lực phán đoán', 'bi kịch', 'cái đẹp'] },
  { label: 'Đạo đức học', forms: ['đạo đức học', 'luân lý', 'ethics', 'moral philosophy'], near: ['đức hạnh', 'virtue', 'công bằng', 'justice'] },
  { label: 'Ý thức, tâm trí', forms: ['ý thức', 'tâm trí', 'consciousness', 'philosophy of mind', 'nhận thức luận', 'epistemology'], near: ['nhận thức', 'cognition', 'hiện tượng học', 'phenomenology'] },
  { label: 'Hiện tượng học', forms: ['hiện tượng học', 'phenomenology'], near: ['husserl', 'heidegger', 'merleau-ponty', 'hữu thể và thời gian', 'being and time'] },
  { label: 'Hiện sinh', forms: ['hiện sinh', 'existentialism', 'existential'], near: ['sartre', 'camus', 'kierkegaard', 'heidegger', 'buồn nôn'] },
  { label: 'Hậu hiện đại, lý thuyết phê phán', forms: ['hậu hiện đại', 'postmodern', 'postmodernism', 'lý thuyết phê phán', 'critical theory', 'trường phái frankfurt'], near: ['lyotard', 'foucault', 'derrida', 'habermas', 'adorno', 'marcuse', 'giải cấu trúc'] },
  // Phật giáo, tôn giáo
  { label: 'Phật giáo Theravāda', forms: ['theravada', 'phật giáo nguyên thủy', 'nam tông', 'phật giáo nam tông', 'nguyên thủy'], near: ['nikaya', 'trung bộ', 'trường bộ', 'tương ưng bộ', 'tăng chi bộ', 'thanh tịnh đạo', 'visuddhimagga', 'pali', 'hộ tông'] },
  { label: 'Vi diệu pháp', forms: ['vi diệu pháp', 'thắng pháp', 'abhidhamma', 'a tỳ đàm'], near: ['patthana', 'duyên hệ', 'thắng pháp tập yếu', 'abhidhammattha', 'duyên khởi'] },
  { label: 'Triết học Phật giáo', forms: ['triết học phật giáo', 'tư tưởng phật giáo', 'phật học', 'buddhist philosophy', 'buddhism'], near: ['duyên khởi', 'vô ngã', 'nghiệp', 'tứ diệu đế', 'giải thoát', 'phật giáo', 'thích minh châu'] },
  { label: 'Phật giáo Việt Nam', forms: ['phật giáo việt nam', 'giáo hội phật giáo'], near: ['trúc lâm', 'trần nhân tông', 'khóa hư lục', 'hộ quốc an dân', 'phật giáo nhập thế', 'thiền uyển tập anh'] },
  { label: 'Tín ngưỡng, tôn giáo', forms: ['tín ngưỡng', 'tôn giáo', 'religion', 'religious'], near: ['thờ cúng tổ tiên', 'thờ mẫu', 'lễ hội', 'nghi lễ', 'ritual'] },
  // Việt Nam, khu vực
  { label: 'Khmer Nam Bộ', forms: ['khmer', 'người khmer', 'khơ me', 'khơ-me'], near: ['chol chnam thmay', 'kinh lá buông', 'chùa khmer', 'nam tông', 'đồng bằng sông cửu long', 'an giang', 'trà vinh', 'sóc trăng'] },
  { label: 'Nam Bộ', forms: ['nam bộ', 'nam kỳ', 'đồng bằng sông cửu long', 'miền tây nam bộ'], near: ['gia định', 'sài gòn', 'khai phá', 'an giang', 'tây ninh', 'đồng nai'] },
  { label: 'Dân tộc thiểu số', forms: ['dân tộc thiểu số', 'các dân tộc', 'tộc người', 'ethnic', 'ethnicity'], near: ['hmông', "h'mông", 'chăm', 'tây nguyên', 'nhân học', 'anthropology'] },
  { label: 'Tư tưởng Hồ Chí Minh', forms: ['tư tưởng hồ chí minh', 'hồ chí minh toàn tập', 'chủ tịch hồ chí minh', 'hồ chí minh'], near: ['di chúc', 'đường kách mệnh', 'sửa đổi lối làm việc', 'nguyễn ái quốc'] },
  { label: 'Tư tưởng Việt Nam', forms: ['tư tưởng việt nam', 'lịch sử tư tưởng việt nam', 'triết học việt nam', 'vietnamese thought'], near: ['trần đức thảo', 'phan châu trinh', 'nguyễn an ninh', 'trần đình hượu', 'kim định', 'tam giáo'] },
  { label: 'Đổi Mới', forms: ['đổi mới', 'xé rào', 'phá rào', 'thời bao cấp', 'renovation'], near: ['kinh tế thị trường', 'đại hội vi', 'khoán', 'bao cấp'] },
  { label: 'Giao lưu, tiếp biến văn hóa', forms: ['giao lưu văn hóa', 'tiếp biến văn hóa', 'tiếp xúc văn hóa', 'biến đổi văn hóa', 'acculturation'], near: ['bản sắc văn hóa', 'cơ sở văn hóa', 'hội nhập', 'toàn cầu hóa', 'globalization'] },
  { label: 'Quan hệ quốc tế, ngoại giao', forms: ['quan hệ quốc tế', 'ngoại giao', 'international relations', 'diplomacy', 'đối ngoại'], near: ['quyền lực mềm', 'soft power', 'asean', 'địa chính trị', 'geopolitics'] },
  // Khác
  { label: 'Dịch thuật', forms: ['dịch thuật', 'dịch thuật học', 'biên dịch', 'phiên dịch', 'translation', 'translator', 'translators', 'interpreting'], near: ['bản dịch', 'localization', 'post-editing', 'dịch máy', 'machine translation'] },
  { label: 'Ngôn ngữ học', forms: ['ngôn ngữ học', 'linguistics', 'triết học ngôn ngữ', 'philosophy of language'], near: ['cao xuân hạo', 'ngữ pháp', 'ngữ nghĩa', 'semantics', 'saussure'] },
  { label: 'Giáo dục', forms: ['giáo dục', 'education', 'sư phạm', 'pedagogy', 'giáo dục đại học', 'higher education'], near: ['dạy học', 'giảng dạy', 'teaching', 'dewey', 'freire', 'học liệu'] },
  { label: 'Truyền thông', forms: ['truyền thông', 'báo chí', 'media', 'communication', 'journalism', 'mass communication'], near: ['marketing', 'tuyên truyền', 'propaganda', 'dư luận xã hội'] },
  { label: 'Phương pháp nghiên cứu', forms: ['phương pháp nghiên cứu', 'phương pháp luận', 'research method', 'research methods', 'methodology'], near: ['viết luận văn', 'nghiên cứu khoa học', 'phân tích dữ liệu'] },
]
