'use strict';

// Bài học biên soạn mới theo các chủ đề; không phải nguyên văn Tam tạng.
// Các bài Abhidhamma dựa trên Abhidhammattha Saṅgaha (cẩm nang hậu kinh điển).
const dhammaLessons = [
  {
    "track": "tong-quan",
    "id": "tam-tang",
    "title": "Tam tạng Pāli là gì?",
    "pali": "Tipiṭaka",
    "goal": "Phân biệt ba tạng, cách tra mã văn bản và vị trí của chú giải.",
    "body": "Tam tạng Pāli là kho văn bản kinh điển của truyền thống Theravāda. Tạng Kinh tập hợp các bài giảng; Tạng Luật quy định đời sống và tổ chức Tăng đoàn; Tạng Vi diệu pháp phân tích, phân loại và khảo sát các quan hệ giữa pháp. Các tạng liên hệ nhưng không đồng nhất về thể loại. Thanh Tịnh Đạo và Thắng Pháp Tập Yếu Luận là tác phẩm luận giải, không phải một tạng thứ tư.",
    "diagrams": [
      ": Tam tạng Pāli | Tạng Kinh = Sutta Piṭaka | Tạng Luật = Vinaya Piṭaka | Tạng Vi diệu pháp = Abhidhamma Piṭaka",
      "vs Phân biệt nguồn | Kinh điển = ba tạng | Hậu kinh điển = chú giải; luận giải; sử truyện"
    ],
    "example": "Khi nghiên cứu về tâm, có thể đọc một bài kinh rồi đối chiếu Pháp Tụ và một luận giải; ghi rõ mỗi nhận định thuộc tầng nguồn nào.",
    "question": "Thanh Tịnh Đạo có thuộc Tam tạng không?",
    "answer": "Không. Đây là luận giải hậu kinh điển của Buddhaghosa.",
    "refs": [
      "tang-kinh",
      "tang-luat",
      "vi-dieu-phap"
    ],
    "source": "Tam tạng · mục lục",
    "url": "https://84000.org/tipitaka/english/"
  },
  {
    "track": "tong-quan",
    "id": "tang-kinh",
    "title": "Bản đồ Tạng Kinh",
    "pali": "Sutta Piṭaka",
    "goal": "Nhận diện năm bộ Nikāya và cách chọn văn bản.",
    "body": "Trường Bộ gồm các bài dài, Trung Bộ các bài trung bình, Tương Ưng Bộ tổ chức theo tương ưng chủ đề, Tăng Chi Bộ sắp theo số lượng pháp, Tiểu Bộ gồm nhiều tập hợp khác nhau. Đây là đặc điểm tổ chức, không phải thứ bậc giá trị. Mã kinh giúp đối chiếu giữa các bản dịch.",
    "diagrams": [
      ": Năm Nikāya | DN = Trường Bộ | MN = Trung Bộ | SN = Tương Ưng Bộ | AN = Tăng Chi Bộ | KN = Tiểu Bộ"
    ],
    "example": "Muốn học bốn thánh đế, mở SN 56.11; muốn khảo sát các uẩn, tìm SN 22 và đối chiếu MN 109.",
    "question": "SN 22.59 nằm trong bộ nào?",
    "answer": "Tương Ưng Bộ, tương ưng Uẩn.",
    "refs": [
      "tang-kinh/truong-bo",
      "tang-kinh/trung-bo",
      "tang-kinh/tuong-ung-bo",
      "tang-kinh/tang-chi-bo",
      "tang-kinh/tieu-bo"
    ],
    "source": "SuttaCentral · Kinh văn Pāli",
    "url": "https://suttacentral.net/"
  },
  {
    "track": "tong-quan",
    "id": "tang-luat",
    "title": "Bản đồ Tạng Luật",
    "pali": "Vinaya Piṭaka",
    "goal": "Hiểu sự khác nhau giữa điều học, thủ tục và phần tổng tập.",
    "body": "Phân tích giới bổn (Suttavibhaṅga) trình bày điều học, trường hợp và giải thích; Hợp phần (Khandhaka) gồm các quy định và sự việc liên quan đến sinh hoạt Tăng đoàn; Tập Yếu (Parivāra) hệ thống hóa nội dung luật để học và đối chiếu. Không đồng nhất một điều học dành cho tu sĩ với quy tắc dành cho mọi cư sĩ.",
    "diagrams": [
      ": Tạng Luật | Suttavibhaṅga = điều học; giải thích | Khandhaka = Đại phẩm; Tiểu phẩm | Parivāra = tổng tập hệ thống"
    ],
    "example": "Muốn tìm quy định về lễ Kaṭhina, ưu tiên tra Hợp phần, thay vì tìm một lời dạy ngẫu nhiên trong Tạng Kinh.",
    "question": "Vì sao đọc điều học cần xét trường hợp?",
    "answer": "Bối cảnh, đối tượng áp dụng và các điều kiện có ý nghĩa đối với cách hiểu luật.",
    "refs": [
      "tang-luat/phan-tich-gioi",
      "tang-luat/hop-phan",
      "tang-luat/tap-yeu"
    ],
    "source": "Tỳ khưu Indacanda · Giới thiệu Tạng Luật",
    "url": "https://budsas.panha.vn/uni/u-luat-ptg/luat-intro.html"
  },
  {
    "track": "tong-quan",
    "id": "tu-de",
    "title": "Bốn sự thật và con đường tu tập",
    "pali": "Cattāri ariyasaccāni",
    "goal": "Nắm mối liên hệ giữa khổ, nguyên nhân, đoạn diệt và đường tu.",
    "body": "Bốn thánh đế đặt ra vấn đề khổ, nguồn gốc của khổ, sự diệt khổ và con đường đưa đến diệt khổ. Mỗi đế đi với một nhiệm vụ: hiểu rõ, đoạn trừ, chứng ngộ và tu tập. Bát chánh đạo thường được nhóm theo giới, định và tuệ. Đây không chỉ là bảng lý thuyết mà còn là định hướng thực hành.",
    "diagrams": [
      ": Bốn đế và nhiệm vụ | Khổ (dukkha) = hiểu rõ | Tập (samudaya) = đoạn trừ | Diệt (nirodha) = chứng ngộ | Đạo (magga) = tu tập",
      ": Ba nhóm của đạo | Tuệ = chánh kiến; chánh tư duy | Giới = chánh ngữ; chánh nghiệp; chánh mạng | Định = chánh tinh tấn; chánh niệm; chánh định"
    ],
    "example": "Khi nhận ra căng thẳng liên hệ với sự bám víu, phân biệt việc nhận biết khổ với việc tu tập để giảm điều kiện dẫn đến khổ.",
    "question": "Diệt đế và Đạo đế khác nhau ở đâu?",
    "answer": "Diệt là sự chấm dứt khổ; Đạo là con đường phải tu tập.",
    "refs": [
      "tang-kinh/tuong-ung-bo"
    ],
    "source": "SN 56.11 · Kinh Chuyển pháp luân",
    "url": "https://suttacentral.net/sn56.11"
  },
  {
    "track": "tong-quan",
    "id": "duyen-khoi",
    "title": "Duyên khởi và vô ngã",
    "pali": "Paṭiccasamuppāda · anattā",
    "goal": "Thấy hiện tượng bị điều kiện hóa không đòi hỏi một bản ngã thường hằng.",
    "body": "Duyên khởi trình bày sự sinh và diệt của khổ trong tương thuộc. Mười hai chi là một cách triển khai quan hệ ấy; không nên xem mọi điều kiện như một chuỗi tuyến tính cứng nhắc. Vô ngã không phủ nhận kinh nghiệm hay trách nhiệm quy ước: các uẩn không phải một tự ngã bất biến và hoàn toàn làm chủ được.",
    "diagrams": [
      "> Mười hai chi (trình bày theo thứ tự kinh) | Vô minh > Hành > Thức > Danh–sắc > Lục nhập > Xúc > Thọ > Ái > Thủ > Hữu > Sinh > Lão tử",
      ": Năm uẩn | Sắc | Thọ | Tưởng | Hành | Thức"
    ],
    "example": "Cảm giác khó chịu có thể là điều kiện cho phản ứng, nhưng không bắt buộc mọi người phản ứng giống nhau. Hãy phân biệt điều kiện với định mệnh.",
    "question": "Vô ngã có nghĩa là không có hành động hay trách nhiệm không?",
    "answer": "Không; nó bác bỏ sự đồng nhất các pháp biến đổi với một tự ngã bất biến.",
    "refs": [
      "tang-kinh/tuong-ung-bo",
      "vi-dieu-phap/phan-tich"
    ],
    "source": "SN 12.2 · Phân tích duyên khởi",
    "url": "https://suttacentral.net/sn12.2"
  },
  {
    "track": "abhidhamma",
    "id": "ban-do",
    "title": "Tổng quan Vi diệu pháp và bảy bộ luận",
    "pali": "Abhidhamma Piṭaka",
    "goal": "Nắm chức năng từng bộ và cách học theo chủ đề.",
    "body": "Vi diệu pháp phân tích các pháp và quan hệ điều kiện theo một hệ thống thuật ngữ. Bảy bộ kinh điển có phương pháp khác nhau: từ phân loại đến phân tích, đối chiếu khái niệm, luận biện và duyên hệ. Giáo trình này tổ chức theo chủ đề của Thắng Pháp Tập Yếu Luận (Abhidhammattha Saṅgaha), một cẩm nang hậu kinh điển, rồi dẫn về bảy bộ.",
    "diagrams": [
      ": Bảy bộ luận | Pháp Tụ = phân loại pháp | Phân Tích = phân tích chủ đề | Chất Ngữ = đối chiếu uẩn, xứ, giới | Nhân Chế Định = các hạng người | Ngữ Tông = luận biện | Song Đối = kiểm tra thuật ngữ theo cặp | Vị Trí = các quan hệ duyên"
    ],
    "example": "Nghiên cứu bản chất ý thức: đọc Pháp Tụ để nắm phân loại tâm, Phân Tích để đối chiếu thức uẩn, Vị Trí để hiểu quan hệ trợ duyên.",
    "question": "Vị Trí và Pháp Tụ khác nhau về trọng tâm thế nào?",
    "answer": "Pháp Tụ phân loại pháp; Vị Trí khảo sát các quan hệ trợ duyên.",
    "refs": [
      "vi-dieu-phap/phap-tu",
      "vi-dieu-phap/phan-tich",
      "vi-dieu-phap/chat-ngu",
      "vi-dieu-phap/nhan-che-dinh",
      "vi-dieu-phap/ngu-tong",
      "vi-dieu-phap/song-doi",
      "vi-dieu-phap/vi-tri"
    ],
    "source": "Cẩm nang · Mở đầu, cấu trúc Saṅgaha",
    "url": "https://www.bps.lk/olib/bp/bp304s_Bfodhi_Comprehensive_Manual_of_Abhidhamma.pdf"
  },
  {
    "track": "abhidhamma",
    "id": "bon-phap",
    "title": "Bốn pháp chân đế và chế định",
    "pali": "Paramattha · paññatti",
    "goal": "Phân biệt tâm, tâm sở, sắc pháp, Niết-bàn và khái niệm quy ước.",
    "body": "Theo hệ thống Saṅgaha, bốn phạm trù chân đế gồm tâm, tâm sở, sắc và Niết-bàn. Ba loại đầu là hữu vi; Niết-bàn được trình bày là vô vi. Paññatti (chế định) giúp gọi tên, phân loại và giao tiếp về nhiều hiện tượng, nhưng không phải loại thứ năm của nhóm chân đế. Đây là cách phân tích truyền thống, không phải danh mục thực thể của vật lý học.",
    "diagrams": [
      ": Bốn pháp chân đế | Hữu vi = citta (tâm); cetasika (tâm sở); rūpa (sắc) | Vô vi = Nibbāna (Niết-bàn)",
      "vs Hai bình diện | Chân đế = phân tích pháp | Chế định = tên gọi, khái niệm quy ước"
    ],
    "example": "Từ 'người đang nghe' là cách nói quy ước; theo Vi diệu pháp có thể phân tích các điều kiện vật chất, tâm nghe và tâm sở tương ứng.",
    "question": "Paññatti có phải pháp chân đế thứ năm không?",
    "answer": "Không. Chế định là phạm trù khái niệm quy ước.",
    "refs": [
      "vi-dieu-phap/phap-tu",
      "vi-dieu-phap/nhan-che-dinh"
    ],
    "source": "Cẩm nang · Chương I, VIII",
    "url": "https://www.bps.lk/olib/bp/bp304s_Bfodhi_Comprehensive_Manual_of_Abhidhamma.pdf"
  },
  {
    "track": "abhidhamma",
    "id": "tam",
    "title": "Tâm và 89/121 loại tâm",
    "pali": "Citta",
    "goal": "Hiểu tâm như sự biết cảnh, các nhóm tâm và hai cách đếm.",
    "body": "Citta là sự biết đối tượng trong hệ thống phân tích Abhidhamma. Tâm không phải linh hồn bất biến. Phân loại gồm dục giới, sắc giới, vô sắc giới và siêu thế. Hệ thống 89 tâm có 8 tâm siêu thế; cách triển khai 121 tâm phân mỗi tâm siêu thế theo năm tầng thiền thành 40. Những con số là loại tâm, không phải số tâm tồn tại đồng thời.",
    "diagrams": [
      ": 89 tâm | Dục giới = 54 | Sắc giới = 15 | Vô sắc giới = 12 | Siêu thế = 8",
      "vs Hai cách đếm | 89 tâm = 81 tâm hiệp thế + 8 tâm siêu thế | 121 tâm = 81 tâm hiệp thế + 40 tâm siêu thế (8 × 5 tầng thiền)"
    ],
    "example": "Thấy màu sắc không đồng nghĩa với phán đoán rằng vật đẹp; đây là những chức năng nhận thức khác nhau.",
    "question": "Vì sao có hai tổng số 89 và 121?",
    "answer": "Vì 8 tâm siêu thế được triển khai thành 40 theo năm tầng thiền.",
    "refs": [
      "vi-dieu-phap/phap-tu"
    ],
    "source": "Cẩm nang · Chương I",
    "url": "https://www.bps.lk/olib/bp/bp304s_Bfodhi_Comprehensive_Manual_of_Abhidhamma.pdf"
  },
  {
    "track": "abhidhamma",
    "id": "tam-so",
    "title": "52 tâm sở",
    "pali": "Cetasika",
    "goal": "Phân biệt các yếu tố đi kèm tâm và bốn nhóm tâm sở.",
    "body": "Tâm sở đồng sinh, đồng diệt với tâm, có cùng cảnh và cùng sở y khi có sở y vật chất. Hệ thống 52 gồm 7 biến hành, 6 biệt cảnh, 14 bất thiện và 25 tịnh hảo. Nhóm biến hành hiện diện trong mọi tâm; những tâm sở còn lại phụ thuộc loại tâm. Tâm sở không phải các bộ phận vật chất của não.",
    "diagrams": [
      ": 52 tâm sở | 7 biến hành = xúc; thọ; tưởng; tư; nhất hành; mạng quyền; tác ý | 6 biệt cảnh | 14 bất thiện | 25 tịnh hảo"
    ],
    "example": "Hai người nhìn cùng một vật nhưng có phản ứng khác nhau; phân tích tâm sở giúp diễn tả khác biệt giữa chú ý, cảm thọ, tham hoặc vô tham.",
    "question": "Có phải tất cả 52 tâm sở xuất hiện trong mọi tâm?",
    "answer": "Không. Chỉ bảy biến hành đi cùng mọi tâm.",
    "refs": [
      "vi-dieu-phap/phap-tu"
    ],
    "source": "Cẩm nang · Chương II",
    "url": "https://www.bps.lk/olib/bp/bp304s_Bfodhi_Comprehensive_Manual_of_Abhidhamma.pdf"
  },
  {
    "track": "abhidhamma",
    "id": "thien-bat-thien",
    "title": "Tâm thiện, bất thiện, quả và duy tác",
    "pali": "Kusala · akusala · vipāka · kiriya",
    "goal": "Phân biệt phẩm chất đạo đức và chức năng của tâm.",
    "body": "Tâm thiện và bất thiện được phân biệt bởi những yếu tố tâm lý, đặc biệt các căn; không thể quyết định chỉ qua cảm giác dễ chịu hay khó chịu. Tâm quả là kết quả nghiệp; duy tác thực hiện chức năng mà không tích lũy nghiệp mới. Trong mẫu đề ba, quả và duy tác thuộc vô ký; vô ký không đồng nghĩa với vô nghĩa.",
    "diagrams": [
      ": Phân loại theo tính chất | Thiện = kusala | Bất thiện = akusala | Vô ký = vipāka (quả); kiriya (duy tác)",
      "vs Các căn | Bất thiện = lobha (tham); dosa (sân); moha (si) | Tịnh hảo = alobha (vô tham); adosa (vô sân); amoha (vô si)"
    ],
    "example": "Một cảm giác dễ chịu khi giúp người và một cảm giác dễ chịu khi tham lợi không tự động thuộc cùng loại tâm.",
    "question": "Tâm quả có phải là một hành động thiện hoặc bất thiện mới không?",
    "answer": "Không; cần phân biệt quả của nghiệp với tác ý tạo nghiệp.",
    "refs": [
      "vi-dieu-phap/phap-tu"
    ],
    "source": "Cẩm nang · Chương I–II",
    "url": "https://www.bps.lk/olib/bp/bp304s_Bfodhi_Comprehensive_Manual_of_Abhidhamma.pdf"
  },
  {
    "track": "abhidhamma",
    "id": "cetana",
    "title": "Tác ý, nghiệp và trách nhiệm",
    "pali": "Cetanā · kamma",
    "goal": "Nắm vai trò của tư/tác ý và phân biệt với kết quả nghiệp.",
    "body": "Tư (cetanā, ý chí hay chủ ý; không đồng nhất với tâm sở tác ý, manasikāra) là tâm sở phối hợp các pháp đi cùng trong hành động hướng đến cảnh. Trong kinh AN 6.63, nghiệp được gắn với tư. Không phải mọi tâm có cetanā đều tạo nghiệp theo cùng nghĩa: tâm quả và tâm duy tác không tạo nghiệp mới như tâm thiện hay bất thiện. Tác ý không phải một chủ thể độc lập đứng ngoài dòng tâm.",
    "diagrams": [
      "> Phân tích hành động có chủ ý | Điều kiện và cảnh > Tâm cùng cetanā và các tâm sở > Hành động thân, khẩu hoặc ý > Quả khi hội đủ duyên"
    ],
    "example": "Khi quyết định trả lời một lời xúc phạm, hãy phân biệt động cơ, lời nói và hậu quả; không suy ngược động cơ chắc chắn chỉ từ kết quả.",
    "question": "Vì sao có cetanā không đồng nghĩa chắc chắn có nghiệp mới?",
    "answer": "Cetanā đi cùng mọi tâm, nhưng chức năng của tâm khác nhau; quả và duy tác không tạo nghiệp mới như thiện hoặc bất thiện.",
    "refs": [
      "vi-dieu-phap/phap-tu",
      "vi-dieu-phap/vi-tri"
    ],
    "source": "AN 6.63 · Kinh Thể nhập",
    "url": "https://suttacentral.net/an6.63"
  },
  {
    "track": "abhidhamma",
    "id": "sac",
    "title": "28 sắc pháp",
    "pali": "Rūpa",
    "goal": "Hiểu cách chia bốn đại và các sắc y sinh.",
    "body": "Saṅgaha trình bày 28 sắc gồm bốn đại chủng và 24 sắc y sinh. Địa, thủy, hỏa, phong được giải thích như các đặc tính vật chất theo truyền thống, không phải bốn nguyên tố hóa học hiện đại. Nghiệp, tâm, nhiệt độ và vật thực là bốn nguồn sinh sắc được trình bày với phạm vi khác nhau.",
    "diagrams": [
      ": 28 sắc | 4 đại chủng = địa; thủy; hỏa; phong | 24 sắc y sinh = các sắc nương đại chủng",
      ": Bốn nguồn sinh sắc | Kamma = nghiệp | Citta = tâm | Utu = nhiệt | Āhāra = vật thực"
    ],
    "example": "Khi chạm tay vào một vật, cảm nhận cứng hoặc mềm là minh họa cho địa đại; không nên đồng nhất địa đại với đất theo hóa học.",
    "question": "Bốn đại có phải là bốn chất hóa học không?",
    "answer": "Không, đây là các phạm trù đặc tính vật chất của Abhidhamma.",
    "refs": [
      "vi-dieu-phap/phap-tu"
    ],
    "source": "Cẩm nang · Chương VI",
    "url": "https://www.bps.lk/olib/bp/bp304s_Bfodhi_Comprehensive_Manual_of_Abhidhamma.pdf"
  },
  {
    "track": "abhidhamma",
    "id": "ngu-uan",
    "title": "Năm uẩn, 12 xứ và 18 giới",
    "pali": "Khandha · āyatana · dhātu",
    "goal": "So sánh ba hệ phân loại cùng một kinh nghiệm.",
    "body": "Năm uẩn nhóm kinh nghiệm thành sắc, thọ, tưởng, hành và thức. Mười hai xứ chia thành sáu nội xứ và sáu ngoại xứ. Mười tám giới phân biệt ba nhóm sáu: căn/ý giới, cảnh và thức giới. Ý xứ của hệ 12 xứ có phạm vi rộng hơn ý giới trong hệ 18 giới. Vì thế đây là các cách phân tích với tiêu chí khác nhau, không phải phép cộng thêm sáu thực thể.",
    "diagrams": [
      ": 5 uẩn | Sắc | Thọ | Tưởng | Hành | Thức",
      ": 18 giới (ba nhóm sáu) | 6 giới căn/ý = nhãn; nhĩ; tỷ; thiệt; thân; ý giới | 6 giới cảnh = sắc; thanh; hương; vị; xúc; pháp giới | 6 giới thức = nhãn; nhĩ; tỷ; thiệt; thân; ý thức"
    ],
    "example": "Ở việc nghe chuông, có tai, âm thanh và nhĩ thức. Khi phân tích uẩn, nhĩ thức thuộc thức uẩn và cảm thọ thuộc thọ uẩn.",
    "question": "Có thể đồng nhất ý xứ với ý giới không?",
    "answer": "Không. Trong hệ Vi diệu pháp, ý xứ bao gồm toàn bộ tâm, còn ý giới chỉ một nhóm chức năng tâm; các thức giới được phân tích riêng.",
    "refs": [
      "vi-dieu-phap/phan-tich",
      "vi-dieu-phap/chat-ngu"
    ],
    "source": "Cẩm nang · Chương VII",
    "url": "https://www.bps.lk/olib/bp/bp304s_Bfodhi_Comprehensive_Manual_of_Abhidhamma.pdf"
  },
  {
    "track": "abhidhamma",
    "id": "lo-tam",
    "title": "Lộ trình tâm qua năm cửa giác quan",
    "pali": "Pañcadvāravīthi",
    "goal": "Nắm các chức năng của một lộ tâm ngũ môn điển hình.",
    "body": "Trong mô hình Saṅgaha, một cảnh giác quan đủ mạnh có thể làm gián đoạn dòng hữu phần và phát sinh tiến trình gồm hướng tâm, thức giác quan, tiếp thọ, suy đạc, xác định, tốc hành và đăng ký cảnh trước khi trở về hữu phần. Không phải mọi cảnh đều đi qua đầy đủ các bước. Đây là mô hình luận giải, không phải kết quả đo thời gian hoạt động não.",
    "diagrams": [
      "> Các chức năng của lộ ngũ môn điển hình | Hữu phần > Hướng ngũ môn > Thức giác quan > Tiếp thọ > Suy đạc > Xác định > Tốc hành > Đăng ký cảnh (nếu có) > Hữu phần"
    ],
    "example": "Nghe một âm thanh là trường hợp minh họa: tâm nghe khác với phản ứng đánh giá âm thanh khó chịu. Sơ đồ không khẳng định có thể quan sát riêng từng sát-na bằng đồng hồ.",
    "question": "Tâm nhĩ thức và tốc hành có cùng chức năng không?",
    "answer": "Không. Nhĩ thức biết âm thanh; tốc hành là giai đoạn hoạt động theo tính chất tâm tương ứng.",
    "refs": [
      "vi-dieu-phap/phap-tu",
      "vi-dieu-phap/vi-tri"
    ],
    "source": "Cẩm nang · Chương IV",
    "url": "https://www.bps.lk/olib/bp/bp304s_Bfodhi_Comprehensive_Manual_of_Abhidhamma.pdf"
  },
  {
    "track": "abhidhamma",
    "id": "y-mon",
    "title": "Lộ trình ý môn và hữu phần",
    "pali": "Manodvāravīthi · bhavaṅga",
    "goal": "Phân biệt lộ ý môn, lộ ngũ môn và hữu phần.",
    "body": "Lộ ý môn có thể lấy đối tượng đã biết hoặc đối tượng tâm lý, không đòi hỏi kích thích giác quan đang hiện diện. Mô hình điển hình gồm sự gián đoạn hữu phần, ý môn hướng tâm, tốc hành và có thể đăng ký cảnh. Hữu phần là thuật ngữ chỉ chức năng tâm ngoài lộ nhận thức chủ động; không đồng nhất vô thức theo tâm phân học.",
    "diagrams": [
      "vs Hai kiểu lộ | Ngũ môn = hướng ngũ môn; thức giác quan; các chức năng tiếp theo | Ý môn = ý môn hướng tâm; tốc hành; đăng ký nếu có",
      "> Lộ ý môn khái quát | Hữu phần > Ý môn hướng tâm > Tốc hành > Đăng ký cảnh (nếu có) > Hữu phần"
    ],
    "example": "Nhớ lại một tiếng chuông hôm qua không cần âm thanh hiện tại; ví dụ giúp phân biệt đối tượng ý môn với cảnh hiện tại ở tai.",
    "question": "Hữu phần có phải là một linh hồn luôn tồn tại không?",
    "answer": "Không; nó được phân tích theo chức năng tâm có điều kiện.",
    "refs": [
      "vi-dieu-phap/phap-tu",
      "vi-dieu-phap/vi-tri"
    ],
    "source": "Cẩm nang · Chương III–V",
    "url": "https://www.bps.lk/olib/bp/bp304s_Bfodhi_Comprehensive_Manual_of_Abhidhamma.pdf"
  },
  {
    "track": "abhidhamma",
    "id": "canh-cua",
    "title": "Cảnh, cửa, sở y và chức năng tâm",
    "pali": "Ārammaṇa · dvāra · vatthu · kicca",
    "goal": "Phân biệt bốn tiêu chí phân tích tâm.",
    "body": "Cảnh là đối tượng được biết; cửa là phương diện qua đó lộ tâm vận hành; sở y là cơ sở vật chất tương ứng khi có, và chức năng là công việc của loại tâm. Các phạm trù liên hệ nhưng không đồng nghĩa. Một tâm có thể được mô tả bằng nhiều tiêu chí phân loại.",
    "diagrams": [
      ": Bốn câu hỏi khi phân tích một tâm | Cảnh = biết cái gì? | Cửa = qua phương diện nào? | Sở y = nương cơ sở nào, nếu có? | Chức năng = làm công việc gì?"
    ],
    "example": "Khi nghe chuông, âm thanh là cảnh; nhĩ môn là cửa; nhĩ căn là sở y của nhĩ thức; chức năng của nhĩ thức là nghe.",
    "question": "Cảnh và cửa có phải cùng một pháp trong ví dụ nghe chuông không?",
    "answer": "Không. Âm thanh là cảnh; nhĩ môn là cửa.",
    "refs": [
      "vi-dieu-phap/phap-tu"
    ],
    "source": "Cẩm nang · Chương III",
    "url": "https://www.bps.lk/olib/bp/bp304s_Bfodhi_Comprehensive_Manual_of_Abhidhamma.pdf"
  },
  {
    "track": "abhidhamma",
    "id": "nghiep",
    "title": "Nghiệp, quả và dòng tiếp nối",
    "pali": "Kamma · vipāka · paṭisandhi",
    "goal": "Phân biệt chức năng tái tục, hữu phần và tử tâm trong hệ thống truyền thống.",
    "body": "Saṅgaha phân tích dòng sống thông qua các chức năng tái tục, hữu phần, tử tâm và các lộ tâm. Tái tục (paṭisandhi) là chức năng nối sang đời sống mới trong mô hình tái sinh Theravāda; tử tâm (cuti) kết thúc đời sống hiện tại. Nghiệp có thể làm duyên cho quả nhưng không phải mọi biến cố đều chỉ do nghiệp quá khứ. Đây là giáo lý truyền thống, không phải một xác nhận khoa học về tái sinh.",
    "diagrams": [
      "> Sơ đồ chức năng theo mô hình truyền thống | Tái tục > Hữu phần xen các lộ tâm > Tử tâm > Tái tục đời sau nếu còn duyên"
    ],
    "example": "Không dùng khái niệm nghiệp để suy kết một người đáng chịu đau khổ; hãy phân biệt mô hình nhân quả với phán xét đạo đức về cá nhân.",
    "question": "Tâm quả có phải tâm tạo nghiệp mới?",
    "answer": "Không. Cần phân biệt nghiệp và quả.",
    "refs": [
      "vi-dieu-phap/phap-tu",
      "vi-dieu-phap/vi-tri"
    ],
    "source": "Cẩm nang · Chương V",
    "url": "https://www.bps.lk/olib/bp/bp304s_Bfodhi_Comprehensive_Manual_of_Abhidhamma.pdf"
  },
  {
    "track": "abhidhamma",
    "id": "duyen-he",
    "title": "Duyên khởi và 24 duyên hệ",
    "pali": "Paṭiccasamuppāda · Paṭṭhāna",
    "goal": "Phân biệt hai phương pháp khảo sát tính điều kiện.",
    "body": "Duyên khởi trình bày quan hệ sinh khởi và đoạn diệt trong vấn đề khổ. Paṭṭhāna khảo sát 24 kiểu trợ duyên giữa các pháp, bao gồm các quan hệ có thể đồng thời hoặc trước–sau. Chúng có liên hệ nhưng không phải hai danh sách tương ứng một-một. Khi học mỗi duyên, xác định pháp năng duyên, pháp sở duyên và cơ chế trợ giúp.",
    "diagrams": [
      "vs Hai cách khảo sát | Duyên khởi = 12 chi theo trình bày thường gặp; sinh và diệt khổ | Duyên hệ = 24 loại quan hệ; khảo sát phạm vi các pháp",
      "> Phân tích một duyên | Pháp năng duyên > Cách trợ giúp cụ thể > Pháp sở duyên"
    ],
    "example": "Khi biết một màu sắc, có thể hỏi về cảnh duyên; khi phân tích các tâm nối tiếp, khảo sát vô gián duyên. Một tình huống có thể liên quan nhiều duyên.",
    "question": "24 duyên có phải 24 bước nối tiếp nhau?",
    "answer": "Không. Chúng là kiểu quan hệ trợ duyên, không phải chuỗi thời gian 24 bước.",
    "refs": [
      "vi-dieu-phap/vi-tri",
      "@24-duyen"
    ],
    "source": "Cẩm nang · Chương VIII",
    "url": "https://www.bps.lk/olib/bp/bp304s_Bfodhi_Comprehensive_Manual_of_Abhidhamma.pdf"
  },
  {
    "track": "abhidhamma",
    "id": "niet-ban",
    "title": "Niết-bàn, đạo và quả",
    "pali": "Nibbāna · magga · phala",
    "goal": "Phân biệt đối tượng vô vi với tâm đạo và tâm quả hữu vi.",
    "body": "Niết-bàn là pháp vô vi trong hệ thống Abhidhamma; tâm đạo và tâm quả siêu thế lấy Niết-bàn làm cảnh nhưng bản thân các tâm này vẫn là pháp hữu vi. Đây là sự phân biệt quan trọng: không xem Niết-bàn là một tâm thường tồn hoặc một trạng thái cảm giác dễ chịu kéo dài.",
    "diagrams": [
      "vs Phân biệt | Niết-bàn = vô vi; cảnh của tâm siêu thế | Tâm đạo và tâm quả = hữu vi; biết cảnh Niết-bàn",
      ": Bốn tầng đạo quả | Dự lưu | Nhất lai | Bất lai | A-la-hán"
    ],
    "example": "Khi đọc chữ 'tâm siêu thế', không suy rằng tâm đó trở thành một thực thể bất biến; hãy đối chiếu cảnh và loại tâm.",
    "question": "Niết-bàn có đồng nhất với 8 hay 40 tâm siêu thế không?",
    "answer": "Không; đó là cảnh vô vi, còn các tâm siêu thế là hữu vi.",
    "refs": [
      "vi-dieu-phap/phap-tu",
      "vi-dieu-phap/phan-tich"
    ],
    "source": "Cẩm nang · Chương I, VI, IX",
    "url": "https://www.bps.lk/olib/bp/bp304s_Bfodhi_Comprehensive_Manual_of_Abhidhamma.pdf"
  },
  {
    "track": "abhidhamma",
    "id": "thien",
    "title": "Thiền chỉ, thiền quán và tuệ",
    "pali": "Samatha · vipassanā",
    "goal": "Hiểu mục đích của định và tuệ trong chương cuối Saṅgaha.",
    "body": "Thiền chỉ phát triển an tĩnh và định, thiền quán khảo sát các pháp hữu vi dưới những đặc tướng vô thường, khổ, vô ngã. Chúng hỗ trợ con đường tu tập nhưng không nên đồng nhất các tầng thiền với các tuệ quán hoặc coi sơ đồ là hướng dẫn tự chứng ngộ. Saṅgaha trình bày đề mục và tiến trình thực hành; Thanh Tịnh Đạo triển khai chi tiết hơn.",
    "diagrams": [
      ": Hai mặt thực hành | Samatha = an tĩnh; định | Vipassanā = vô thường; khổ; vô ngã",
      "> Hướng học | Giới > Định > Tuệ"
    ],
    "example": "Trong việc học kinh niệm hơi thở, phân biệt chú ý đến sự ổn định với việc quán sát tính thay đổi của kinh nghiệm; dùng hướng dẫn của người có chuyên môn.",
    "question": "Thiền chỉ và thiền quán có cùng một trọng tâm không?",
    "answer": "Không. Định và tuệ có chức năng phân biệt nhưng có thể hỗ trợ nhau.",
    "refs": [
      "luan-su/thanh-tinh-dao",
      "tang-kinh/trung-bo"
    ],
    "source": "Cẩm nang · Chương IX",
    "url": "https://www.bps.lk/olib/bp/bp304s_Bfodhi_Comprehensive_Manual_of_Abhidhamma.pdf"
  },
  {
    "track": "abhidhamma",
    "id": "triet-hoc",
    "title": "Bản chất ý thức dưới góc nhìn triết học",
    "pali": "Citta · vijānana · anattā",
    "goal": "Chuyển từ học thuật ngữ sang nghiên cứu triết học ý thức.",
    "body": "Tách ba bình diện: bản thể luận (tâm là loại pháp nào), nhận thức luận (tâm biết cảnh ra sao), và đạo đức học/tâm lý học (tâm cùng các yếu tố nào). Abhidhamma trình bày tâm như một pháp hữu vi biết cảnh, đồng sinh với tâm sở và được điều kiện hóa. Có thể đối chiếu với triết học tâm trí hoặc AI ở bình diện khái niệm, nhưng không suy rằng lộ tâm là kiến trúc máy tính hay hệ thống xử lý thông tin tất yếu có kinh nghiệm chủ quan. Đây là câu hỏi nghiên cứu mở, không phải kết luận của kinh điển.",
    "diagrams": [
      ": Ba bình diện phân tích | Bản thể luận = tính hữu vi; vô ngã | Nhận thức luận = tâm biết cảnh; tâm sở | Đạo đức học = cetanā; căn thiện và bất thiện",
      "vs Đối chiếu có giới hạn | Mô hình Abhidhamma = pháp; cảnh; duyên | AI = thuật toán; biểu diễn; xử lý thông tin | Câu hỏi mở = tương đồng chức năng có đủ để kết luận có ý thức?"
    ],
    "example": "Khi viết bài về bản chất ý thức, lập bảng thuật ngữ citta, viññāṇa, mano theo ngữ cảnh kinh và luận; tránh dịch tất cả thành một khái niệm hiện đại duy nhất.",
    "question": "Mô phỏng chức năng nhận thức có tự động chứng minh máy có ý thức theo Vi diệu pháp không?",
    "answer": "Không. Đó là một suy luận cần lập luận riêng; tương đồng chức năng không đủ.",
    "refs": [
      "vi-dieu-phap/phap-tu",
      "vi-dieu-phap/phan-tich",
      "vi-dieu-phap/vi-tri"
    ],
    "source": "Cẩm nang · Chương I–IV, VIII",
    "url": "https://www.bps.lk/olib/bp/bp304s_Bfodhi_Comprehensive_Manual_of_Abhidhamma.pdf"
  }
];
