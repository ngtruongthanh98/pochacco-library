'use strict';

// Mỗi hàng gồm mã kinh, tựa, vai, mở cảnh, hai cặp hành động và phát hiện,
// vấn đề, hai cách đáp, hai hệ quả, ý kinh và câu tự xét. Lời thoại là hư cấu.
const sutraJourney = (() => {
  const rows = [
 [
  "an3.65",
  "Tin đồn bên giếng",
  "Người gánh nước ở Kesaputta",
  "Một khách buôn bảo nhà thợ gốm đã làm bẩn giếng. Cả xóm muốn đuổi họ đi trước khi trời tối. Em gái bạn hỏi “Ai cũng nói vậy, chắc đúng rồi chứ?”",
  "Tìm người đầu tiên kể chuyện",
  "Ba người cùng dẫn bạn về một khách buôn. Ông chỉ thấy nước đục sau mưa.",
  "Đến lò gốm hỏi chuyện",
  "Người thợ chỉ cho bạn vệt bùn từ triền dốc. Anh cũng chưa biết nước đục từ đâu.",
  "Trưởng làng giục bạn lên tiếng. Bạn sẽ đề nghị gì?",
  "Cùng kiểm tra nguồn nước và cân nhắc thiệt hại trước khi kết tội",
  "Tin theo số đông để cả làng sớm yên lòng",
  "Cả xóm hoãn việc đuổi người. Hai gia đình cùng đi men theo dòng nước.",
  "Người thợ gói đồ ra đi. Đến chiều, giếng vẫn đục và dân làng vẫn chưa biết nguyên do.",
  "Khi xét một lời khuyên, hãy xem động cơ, nhận xét của người trí và hậu quả khi làm theo.",
  "Nếu ghét người thợ từ trước, điều gì dễ bị bỏ qua?"
 ],
 [
  "snp2.4",
  "Ánh sao trên Kỳ Viên",
  "Một vị thiên trẻ",
  "Đêm xuống, các vị thiên tranh luận về điềm lành. Bạn đến Kỳ Viên nghe pháp rồi ghé một mái nhà đang chuẩn bị lễ mừng.",
  "Quan sát sân lễ",
  "Gia chủ mải tìm giờ tốt. Người mẹ già vẫn một mình gánh nước.",
  "Theo cậu con trai vào bếp",
  "Cậu để dành phần cơm cho mẹ nhưng ngại lỡ lúc ngắm sao.",
  "Cậu hỏi bạn nên làm gì khi sao mai sắp tắt.",
  "Đỡ gánh nước và mang cơm cho mẹ",
  "Chờ đến khi sao mai hiện lại mới giúp mẹ",
  "Hai mẹ con ăn cùng nhau khi sân còn đẫm sương.",
  "Lúc cậu trở về, mẹ đã tự gánh xong cả hai chum.",
  "Phụng dưỡng cha mẹ và chăm sóc gia đình là những điều lành có thể thực hiện hằng ngày.",
  "Hôm nay bạn có thể làm điều lành nào mà không cần chờ dịp?"
 ],
 [
  "dn31",
  "Sáu phương trước sân nhà",
  "Con một nhà buôn",
  "Bạn đang lễ sáu phương ngoài thành Rājagaha. Người học việc chạy đến báo một phu xe bị sốt, nhưng đoàn xe sắp khởi hành.",
  "Ghé chỗ phu xe",
  "Anh lo mất phần công nếu xin nghỉ.",
  "Hỏi người coi đoàn",
  "Một người có thể đổi ca, miễn là bạn nhận phần kiểm hàng.",
  "Bạn sẽ chăm lo cho người làm thế nào?",
  "Sắp lại việc vừa sức và lo cho người bệnh",
  "Giữ ca như cũ rồi thưởng khi giao hàng xong",
  "Người bệnh được nghỉ. Bạn ở lại đếm những bao gạo cuối cùng.",
  "Xe đi đúng hẹn nhưng người phu phải cố gượng suốt đường.",
  "Sáu phương gợi những quan hệ có bổn phận hai chiều. Người chủ cần quan tâm sức lực và bệnh tình của người làm.",
  "Trong quan hệ này, mỗi bên có thể chăm lo cho bên kia ra sao?"
 ],
 [
  "an8.54",
  "Kho lúa cuối mùa",
  "Người làm ruộng",
  "Nhà vừa thu hoạch khá. Bạn được mời góp lúa mở hội, còn mái kho đã thủng hai chỗ.",
  "Đếm lúa cùng người nhà",
  "Sau khi trừ giống và phần ăn, nhà còn dư ba giỏ.",
  "Thăm người bạn giỏi canh tác",
  "Bạn ấy kể mùa trước lúa ẩm vì mái dột dù vụ mùa rất tốt.",
  "Bạn tính phần cho hội làng thế nào?",
  "Giữ phần sửa kho và giống, góp trong mức còn dư",
  "Hứa góp bằng nhà giàu nhất rồi tính sau",
  "Kho được lợp trước mưa. Cả nhà vẫn có phần góp vui.",
  "Đến ngày sửa kho, bạn phải xin lại phần giống đã hứa.",
  "Siêng năng, gìn giữ thành quả, bạn lành và chi tiêu cân đối hỗ trợ đời sống tại gia.",
  "Điều gì phân biệt giữ gìn tài sản với keo kiệt?"
 ],
 [
  "mn61",
  "Chiếc bình nứt",
  "Chú tiểu mới vào chùa",
  "Bạn vô ý làm nứt bình nước. Một bạn nhỏ định mang bình ấy đi xa. Bạn nhớ bài học về chiếc gương dành cho Rāhula.",
  "Xem lại vết nứt",
  "Nước đã rịn qua đáy bình.",
  "Hỏi người sắp lên đường",
  "Bạn ấy cần mang nước cho cả nhóm qua một đoạn đường khô.",
  "Khi được hỏi bình còn nguyên không, bạn đáp thế nào?",
  "Nói rõ sự việc, đổi bình và báo người giữ kho",
  "Để bạn ấy đi rồi mới báo để khỏi bị trách",
  "Nhóm có nước dùng. Bạn cùng người giữ kho tìm cách sửa bình.",
  "Nửa đường bình đã cạn. Bạn phải đi theo mang nước và kể lại sự việc.",
  "Hãy xét tác hại trước, trong và sau hành động. Khi nhận ra lỗi, thành thật nhìn lại và sửa đổi.",
  "Ở thời điểm nào bạn còn có thể ngăn hậu quả?"
 ],
 [
  "sn56.11",
  "Dưới bóng cây vườn Nai",
  "Người mang cơm đến Isipatana",
  "Một người bạn nghe nói ép thân càng khổ thì càng sớm giải thoát. Anh định bỏ cả bữa ăn để chứng tỏ quyết tâm.",
  "Hỏi bạn mong đạt điều gì",
  "Anh nói mình muốn thoát khỏi sự dằn vặt vì ham muốn.",
  "Nghe nhóm người vừa dự pháp thoại",
  "Họ nhắc đến hai cực đoan và một con đường có tám chi.",
  "Bạn sẽ rủ anh tìm hiểu điều gì tiếp?",
  "Tìm hiểu chánh kiến, chánh tinh tấn và các chi còn lại",
  "Chia đôi số bữa ăn rồi coi đó là toàn bộ Trung đạo",
  "Hai người cùng tìm hiểu vì sao tu tập cần cả hiểu biết và hành động.",
  "Anh vẫn chỉ đếm bữa ăn và chưa biết phải rèn tâm thế nào.",
  "Trung đạo trong bài kinh được trình bày qua Bát chánh đạo. Bốn thánh đế đi cùng bốn nhiệm vụ.",
  "Đâu là điều cần hiểu rõ và đâu là điều cần tu tập?"
 ],
 [
  "mn141",
  "Bốn lời nhắn",
  "Người học bên giảng đường",
  "Sau buổi nghe ngài Sāriputta giảng, bạn nhận bốn thẻ có chữ khổ, tập, diệt, đạo. Một người bạn đã ghép nhầm nhiệm vụ.",
  "Xem thẻ khổ",
  "Bạn ấy ghi “phải đoạn trừ ngay mọi cảm giác khó chịu”.",
  "Xem thẻ đạo",
  "Bạn ấy chỉ ghi “học thuộc tên tám chi”.",
  "Bạn ghép lại hai thẻ ấy thế nào?",
  "Khổ cần hiểu rõ, đạo cần tu tập",
  "Khổ cần tu tập, đạo cần đoạn trừ",
  "Hai bạn thử kể một việc làm thể hiện chánh ngữ.",
  "Người bạn bối rối vì cách ghép này bảo mình từ bỏ đường tu.",
  "Phân biệt đối tượng của mỗi đế giúp hiểu vì sao cần hiểu khổ, đoạn tập, chứng diệt và tu đạo.",
  "Vì sao hiểu tên một chi đạo vẫn chưa đủ?"
 ],
 [
  "sn22.59",
  "Bàn tay người thợ",
  "Thợ dệt ở Bārāṇasī",
  "Bàn tay từng dệt rất đều của bạn nay run khi mệt. Bạn bực vì đã ra lệnh cho nó đứng yên mà không được.",
  "Đặt thoi xuống",
  "Sau lúc nghỉ, độ run thay đổi.",
  "Quan sát nỗi bực",
  "Cơn bực cũng mạnh yếu theo từng lúc, dù bạn muốn nó biến mất ngay.",
  "Bạn rút ra điều gì khi nhìn cả thân và cảm thọ?",
  "Quan sát tính biến đổi và giới hạn của việc làm chủ chúng",
  "Chọn cảm thọ làm cái tôi bất biến thay cho thân",
  "Bạn trở lại khung dệt, nhận ra cả thân và cảm thọ đều đổi thay.",
  "Một lúc sau nỗi bực tan đi, khiến kết luận vừa rồi lung lay.",
  "Bài kinh xét cả năm uẩn theo tính biến đổi, khả năng chi phối và sự chấp giữ là tôi hay của tôi.",
  "Bạn thường đồng nhất mình với uẩn nào?"
 ],
 [
  "sn35.28",
  "Sức nóng ở quầy vải",
  "Người bán vải",
  "Một khách hàng khen quầy bên và chê hàng của bạn trước đám đông. Mặt bạn nóng bừng.",
  "Lắng nghe lời chê",
  "Có một nhận xét cụ thể về đường viền và cả lời so sánh khiến bạn khó chịu.",
  "Nhìn sang quầy bên",
  "Bạn nhận ra mình muốn kéo khách về và đang giận người bán kia.",
  "Bạn chọn cách đáp nào?",
  "Nhận diện sân đang khởi rồi hỏi rõ phần vải bị lỗi",
  "Nói xấu quầy bên để khách đổi ý",
  "Khách chỉ đường chỉ bung. Bạn có thể xử lý việc trước mắt.",
  "Hai quầy cãi nhau và chẳng ai còn nhìn đến tấm vải.",
  "Hình ảnh lửa gợi sức thiêu đốt của tham, sân, si trong kinh nghiệm qua các giác quan.",
  "Trong chuyện này, lời nghe được và sự nóng giận khác nhau thế nào?"
 ],
 [
  "mn9",
  "Chiếc cân nghiêng",
  "Người học việc ở chợ",
  "Chủ quầy đi vắng. Bạn nhận ra chỉ cần đẩy nhẹ quả cân là có thể giữ lại một nắm mè mỗi lượt.",
  "Nhìn vào tay mình",
  "Bạn đang muốn dành số mè đó làm quà riêng.",
  "Nhìn người mua",
  "Bà đang đếm từng đồng để mua đủ mè cho bữa ăn.",
  "Bạn vừa muốn được lợi vừa sợ bị mắng. Bạn làm gì?",
  "Chỉnh cân, trả đủ và nhìn lại lòng tham",
  "Chờ khi có người quan sát mới chỉnh cân",
  "Người mua nhận đủ. Bạn nhận diện được động cơ trước khi nó thành thói quen.",
  "Bạn vẫn bận dò ánh mắt người khác mỗi lần đặt quả cân.",
  "Một cửa vào chánh kiến là hiểu điều bất thiện, điều thiện và các căn của chúng.",
  "Nếu chỉ sợ bị bắt gặp, căn tham đã được hiểu chưa?"
 ],
 [
  "sn12.2",
  "Hương bánh đầu ngõ",
  "Đứa trẻ theo mẹ đi chợ",
  "Bạn đã ăn no. Mùi bánh mật vừa thoảng qua, bạn kéo tay mẹ về phía hàng bánh.",
  "Để ý lúc ngửi",
  "Mùi thơm xuất hiện và đem lại cảm giác dễ chịu.",
  "Để ý bàn tay",
  "Bạn đã nắm chặt túi tiền và nghĩ nhất định phải mua.",
  "Mẹ hỏi “Thích mùi thơm với đòi có bánh có giống nhau không?”",
  "Phân biệt cảm giác dễ chịu với sự thèm muốn đang khởi",
  "Gọi cả hai là một vì chúng nối nhau rất nhanh",
  "Bạn nhận ra mình có thể biết vị dễ chịu mà chưa cần đòi mua.",
  "Khi gió đổi chiều, mùi đã tan nhưng bạn vẫn đòi bánh.",
  "Xúc, thọ và ái là các chi riêng trong duyên khởi. Câu chuyện chỉ minh họa một đoạn của mối liên hệ ấy.",
  "Khi nào cảm giác dễ chịu chuyển thành đòi hỏi?"
 ],
 [
  "sn12.15",
  "Dòng nước ngoài đồng",
  "Người dẫn nước",
  "Hai người bên bờ tranh cãi. Một người bảo dòng nước mãi như cũ, người kia bảo chẳng hề có dòng nước nào.",
  "Đi ngược con mương",
  "Bạn gặp người vừa mở đập.",
  "Đến cuối ruộng",
  "Một nhánh cạn khi cửa dẫn nước khép lại.",
  "Bạn sẽ dẫn hai người quan sát điều gì?",
  "Những điều kiện khiến nước chảy rồi ngừng",
  "Chọn một trong hai ý kiến để chấm dứt tranh cãi",
  "Cả hai thử mở rồi đóng cửa nước và nhìn sự thay đổi.",
  "Cuộc tranh cãi lại bắt đầu khi lượng nước thay đổi.",
  "Ví dụ con mương gợi cách nhìn sự sinh và diệt theo duyên. Kinh Kaccānagotta tránh hai cực đoan về có và không.",
  "Khi nhìn khổ sinh và diệt, bạn cần tìm hiểu duyên nào?"
 ],
 [
  "mn38",
  "Ngọn lửa đổi nhiên liệu",
  "Người nhóm bếp",
  "Bên bếp, một lữ khách cho rằng cùng một thức nguyên vẹn đi qua mọi trải nghiệm. Bạn nhớ ví dụ ngọn lửa trong bài kinh.",
  "Thêm cỏ khô",
  "Lửa cỏ bùng lên rồi tắt nhanh.",
  "Đặt một thanh củi",
  "Ngọn lửa cháy theo thanh củi và tàn khi hết nhiên liệu.",
  "Bạn dùng ví dụ này để giải thích việc thấy và nghe thế nào?",
  "Xét nhãn thức và nhĩ thức theo các duyên tương ứng",
  "Cho rằng cả hai là một vật thường còn đổi chỗ",
  "Hai người lần lượt xét mắt và hình sắc, tai và âm thanh.",
  "Người khách hỏi vì sao thiếu âm thanh thì không có việc nghe âm thanh ấy.",
  "Thức được gọi tên theo duyên mà nó nương vào để sinh khởi. Ví dụ ngọn lửa giúp chất vấn ý niệm về một thức bất biến.",
  "Những điều kiện nào cần cho nhĩ thức?"
 ],
 [
  "mn135",
  "Vị khách bên vệ đường",
  "Con người đánh xe",
  "Một người đi đường bị ốm. Bạn đồng hành quả quyết biết người ấy đã làm gì trong đời trước.",
  "Hỏi căn cứ của anh",
  "Anh chỉ biết người ấy đang bệnh.",
  "Hỏi vị khách cần gì",
  "Ông muốn nhờ gọi người thân ở làng bên.",
  "Bạn chọn việc gì trước khi lên xe?",
  "Giúp liên lạc với gia đình và giữ thái độ thận trọng khi nói về nghiệp",
  "Kể lại suy đoán về quá khứ của ông như một sự thật",
  "Người nhà đến đón. Bạn giữ được điều mình biết trong giới hạn bằng chứng.",
  "Tin đồn lan đến làng trước cả chiếc xe và gia đình phải đính chính.",
  "Bài kinh bàn về hành động và quả. Một hoàn cảnh đơn lẻ chưa đủ để kết luận chính xác về quá khứ của một cá nhân.",
  "Hành động có chủ ý nào đang nằm trong tay bạn?"
 ],
 [
  "an6.63",
  "Hai dấu chân",
  "Người trông vườn",
  "Hai người vừa giẫm lên luống cây non. Chủ vườn hỏi bạn có nên mô tả hai việc hệt nhau không.",
  "Hỏi người thứ nhất",
  "Anh trượt chân khi né chiếc xe và lập tức dựng cây lên.",
  "Hỏi người thứ hai",
  "Anh thừa nhận cố giẫm vì đang giận chủ vườn.",
  "Bạn sẽ kể với chủ vườn những gì?",
  "Kể thiệt hại và tìm hiểu chủ ý của từng người",
  "Chỉ đếm số cây gãy để kết luận chủ ý giống nhau",
  "Hai người cùng khắc phục hư hại, còn chủ ý được xét riêng.",
  "Chủ vườn nghe thêm lời kể và phát hiện bản tường trình thiếu động cơ.",
  "Kinh nhấn mạnh tư (cetanā) khi nói về nghiệp. Vẫn cần quan tâm hậu quả thực tế và việc sửa chữa.",
  "Vì sao hậu quả giống nhau chưa xác định được chủ ý?"
 ],
 [
  "sn22.95",
  "Bọt trôi sông Hằng",
  "Người chèo đò",
  "Đứa con ngồi đầu thuyền vớt một đám bọt, muốn mang về làm quả bóng.",
  "Nhìn sát đám bọt",
  "Từng bóng nhỏ vỡ ra khi chạm tay.",
  "Nhìn qua mạn thuyền",
  "Đám bọt trông đặc từ xa nhưng rời rạc khi đến gần.",
  "Bạn kể con nghe điều gì về hình ảnh bọt nước?",
  "Dùng đám bọt để gợi việc xem xét sắc uẩn có lõi bền chắc hay không",
  "Kết luận mọi thứ đều vô nghĩa nên khỏi chăm sóc thân",
  "Đứa trẻ thử quan sát từng bóng thay vì nắm chặt cả đám.",
  "Đứa trẻ hỏi vì sao cha vẫn phải chèo đò cẩn thận.",
  "Bài kinh ví sắc với khối bọt, thọ với bong bóng nước, tưởng với ảo ảnh, hành với thân chuối và thức với trò huyễn.",
  "Hình ảnh nào trong năm ví dụ khiến bạn muốn quan sát kỹ hơn?"
 ],
 [
  "sn36.6",
  "Chiếc gai trên lối mòn",
  "Người hái củi",
  "Bạn giẫm phải gai. Bàn chân đau, rồi ý nghĩ “Sao chỉ mình tôi khổ?” cứ quay lại.",
  "Ngồi xuống bên đường",
  "Bạn nhận ra cảm giác nhói có lúc mạnh lúc nhẹ.",
  "Nghe dòng suy nghĩ",
  "Bạn bắt đầu trách cả người đã rủ mình đi.",
  "Trong lúc nhờ bạn đồng hành giúp, bạn quan sát điều gì?",
  "Phân biệt cảm giác đau với nỗi bực và lo chồng thêm",
  "Tự trách vì chưa làm cho cơn đau biến mất ngay",
  "Chân vẫn đau nhưng bạn nhận ra lúc oán trách bắt đầu.",
  "Bạn vừa đau vừa thêm thất vọng vì ép mình phải hết đau.",
  "Hai mũi tên minh họa cảm giác đau nơi thân và nỗi khổ tâm có thể phát sinh thêm khi phản ứng.",
  "Đâu là mũi tên thứ hai trong chuyện này?"
 ],
 [
  "mn148",
  "Tiếng sáo bên thành",
  "Người học thổi sáo",
  "Bạn nhắm mắt nghe tiếng sáo. Một người bạn hỏi vì sao hai người cùng nghe mà chỉ một người muốn nghe mãi.",
  "Chú ý lúc âm thanh tới",
  "Có tai, tiếng sáo và sự biết âm thanh.",
  "Chú ý lúc khúc nhạc dừng",
  "Tiếng đã dứt, bạn vẫn muốn nghe thêm.",
  "Bạn xếp các thẻ kinh nghiệm thế nào?",
  "Phân biệt căn, cảnh, thức, xúc, thọ và ái",
  "Xếp mọi thẻ vào một nhóm là tai",
  "Người bạn tìm được chỗ để đặt thẻ muốn nghe thêm.",
  "Khi sáo im mà mong muốn còn, hai bạn không biết đặt nó ở đâu.",
  "Sáu nhóm sáu phân tích nội xứ, ngoại xứ, thức, xúc, thọ và ái qua sáu cửa.",
  "Muốn nghe tiếp khác với biết âm thanh ở điểm nào?"
 ],
 [
  "sn35.95",
  "Bóng áo cuối đường",
  "Người bán hoa",
  "Bạn thoáng thấy vạt áo giống người từng nợ mình. Trong đầu đã hiện ra cả cuộc cãi vã.",
  "Nhìn kỹ màu áo",
  "Bạn mới chỉ thấy một vạt màu nâu.",
  "Để ý câu chuyện trong đầu",
  "Bạn đã hình dung cả lời người kia sẽ nói.",
  "Bạn gặp người mặc áo ở khúc quanh. Bạn làm gì?",
  "Dừng lại ở điều đã thấy rồi xác nhận người ấy",
  "Lên tiếng đòi nợ ngay theo hình dung vừa rồi",
  "Đó là một khách lạ. Bạn tránh được một cuộc đôi co.",
  "Người lạ ngơ ngác. Bạn nhận ra mình đã gắn thêm câu chuyện vào một màu áo.",
  "Bài học gợi thực tập nhận biết điều đang thấy, nghe mà không bị cuốn theo sự chấp giữ và suy diễn.",
  "Bạn đã thêm điều gì vào cái thấy ban đầu?"
 ],
 [
  "mn22",
  "Bè tre qua bến",
  "Người đi đường",
  "Bạn đã vượt dòng nước xiết nhờ một chiếc bè. Đường phía trước là lối rừng hẹp.",
  "Thử nhấc bè lên vai",
  "Bè mắc ngay vào hai thân cây.",
  "Nhìn lại bờ vừa qua",
  "Bạn nhớ rõ vì sao phải kết bè lúc còn bên kia sông.",
  "Bạn sẽ làm gì khi đã đến bờ an toàn?",
  "Đặt bè xuống chỗ thích hợp và đi tiếp",
  "Mang bè theo mãi vì nó từng cứu mình",
  "Bạn đi tiếp và vẫn nhớ cách kết bè khi cần.",
  "Bạn không qua được lối hẹp vì cứ ôm chiếc bè.",
  "Ví dụ chiếc bè nói về công dụng đưa qua và sự buông chấp. Cần hiểu đúng công dụng trước khi nói đến buông bỏ.",
  "Buông bè giữa dòng khác với buông khi đến bờ thế nào?"
 ],
 [
  "mn19",
  "Lời đáp chưa nói",
  "Người học nghề mộc",
  "Một người chê chiếc ghế bạn làm. Suốt buổi bạn nghĩ cách khiến anh ấy xấu hổ.",
  "Xem lại chiếc ghế",
  "Một chân ghế quả thật hơi lệch.",
  "Quan sát ý muốn trả đũa",
  "Càng nghĩ bạn càng khó tập trung vào đường cưa.",
  "Bạn muốn nuôi dưỡng dòng suy nghĩ nào?",
  "Tìm cách sửa ghế và góp ý mà không làm tổn thương",
  "Tập đi tập lại lời chế giễu cho thật sắc",
  "Bạn sửa được chân ghế và hẹn người kia thử lại.",
  "Đến chiều bạn thuộc lòng lời chế giễu, ghế vẫn lệch.",
  "Kinh Song Tầm phân biệt những suy nghĩ hướng đến dục, sân, hại với xuất ly, vô sân, bất hại. Điều thường nghĩ có thể thành khuynh hướng.",
  "Một ý nghĩ được lặp lại sẽ dẫn bạn đến việc gì?"
 ],
 [
  "snp1.8",
  "Khách dưới tán cây",
  "Vị thiên trú trong rừng",
  "Một đoàn người đến nghỉ dưới tán cây của bạn. Họ gây ồn, còn một đứa bé trong đoàn đang sợ bóng tối.",
  "Quan sát đứa bé",
  "Nó nắm áo mẹ và nhìn quanh tìm chỗ trú.",
  "Quan sát lòng mình",
  "Bạn muốn yên tĩnh và nhận ra mình đang nổi giận.",
  "Bạn sẽ khởi tâm thế nào khi đề nghị họ giữ yên lặng?",
  "Mong cả đoàn được an ổn và nhắc họ nhẹ lời",
  "Chỉ mong người mình thích được an ổn",
  "Tiếng nói dịu dần. Bạn vẫn có thể xin sự yên tĩnh mà không mong ai gặp hại.",
  "Sự bực bội vẫn trở lại mỗi khi người bạn không thích cất tiếng.",
  "Tâm từ được trải rộng đến các loài, kể cả chúng sinh xa lạ, yếu hay mạnh, gần hay xa.",
  "Bạn có thể giữ ranh giới mà vẫn mong người kia an lành ra sao?"
 ],
 [
  "mn10",
  "Bốn chỗ quan sát",
  "Người quét sân tu viện",
  "Lá vừa quét xong đã rơi đầy sân. Bạn siết chổi và nhận ra mình bực.",
  "Chú ý tư thế",
  "Hai vai đang co lên, tay nắm chặt.",
  "Chú ý trạng thái tâm",
  "Bạn thấy rõ tâm đang có sân.",
  "Bạn muốn ghi lại quan sát nào thuộc quán tâm?",
  "Biết tâm đang có sân",
  "Biết thân đang đứng",
  "Bạn nhận ra trạng thái tâm trong lúc vẫn tiếp tục quét.",
  "Bạn đã nhận ra tư thế, một quan sát thuộc quán thân. Hãy thử nhìn tiếp trạng thái tâm.",
  "Bốn niệm xứ gồm thân, thọ, tâm và pháp. Một tình huống có thể được quan sát ở nhiều phương diện.",
  "Cảm giác khó chịu thuộc phương diện nào?"
 ],
 [
  "mn118",
  "Hơi thở sau chuyến đò",
  "Người đưa đò",
  "Đã buộc thuyền xong, bạn ngồi dưới bóng cây. Một người bạn mới học hỏi về bước đầu theo dõi hơi thở.",
  "Chú ý hơi thở vào",
  "Bạn nhận biết một hơi vào dài.",
  "Chú ý hơi thở ra",
  "Bạn nhận biết một hơi ra ngắn.",
  "Bạn rủ người bạn thực tập điều gì đầu tiên?",
  "Biết rõ hơi dài hay ngắn khi đang thở",
  "Ép mọi hơi thở dài bằng nhau để tỏ ra thành thạo",
  "Hai người ngồi yên, nhận biết từng hơi theo diễn biến thực tế.",
  "Bạn mải so độ dài và quên nhận biết hơi thở hiện tại.",
  "Nhận biết hơi dài và ngắn mở đầu trình tự mười sáu bước trong bài kinh.",
  "Lúc nào việc đánh giá đã lấn át việc nhận biết?"
 ],
 [
  "sn46.53",
  "Đống lửa gần tàn",
  "Người giữ lửa",
  "Đêm khuya, lửa chỉ còn than hồng. Người bạn học ngồi cạnh đang lờ đờ và hỏi nên bồi dưỡng giác chi nào.",
  "Tìm cành khô",
  "Cành khô bắt lửa khi bạn khơi nhẹ.",
  "Quan sát bó lá ướt",
  "Bạn nhớ lần lá ướt khiến bếp gần tắt hẳn.",
  "Khi tâm trì trệ, bạn sẽ cùng bạn học tìm hiểu nhóm nào?",
  "Trạch pháp, tinh tấn và hỷ",
  "Khinh an, định và xả để làm lắng thêm",
  "Bạn đặt một câu hỏi cụ thể. Người bạn bắt đầu chú ý trở lại.",
  "Bạn nhận ra nhóm làm lắng thích hợp hơn khi tâm đang dao động.",
  "Ví dụ ngọn lửa hướng dẫn chọn giác chi tùy trạng thái tâm. Niệm hữu ích trong cả hai trường hợp.",
  "Nếu tâm đang quá kích động, lựa chọn sẽ thay đổi ra sao?"
 ],
 [
  "sn45.8",
  "Lời truyền qua hai xóm",
  "Người đưa tin",
  "Một người nhờ bạn kể cho xóm bên lời chê mà bạn đã nghe. Hai xóm vốn đang tranh nhau nguồn nước.",
  "Hỏi mục đích người nhờ",
  "Ông muốn xóm bên tức giận và bỏ cuộc họp.",
  "Gặp người phụ trách chia nước",
  "Bà muốn biết chính xác giờ mở mương để hai bên cùng dự.",
  "Bạn sẽ chuyển lời nào?",
  "Chuyển thông tin đã xác nhận để hai bên gặp nhau",
  "Kể lời chê nhằm chia rẽ vì nó từng được nói thật",
  "Đại diện hai xóm có mặt và cùng xem cửa nước.",
  "Lời chê lan đi. Một bên bỏ họp trước khi bàn việc.",
  "Chánh ngữ gồm tránh nói dối, chia rẽ, thô ác và phù phiếm. Một lời đúng sự việc vẫn có thể được dùng để chia rẽ.",
  "Mục đích của lời nói đã ảnh hưởng đến lựa chọn ra sao?"
 ],
 [
  "mn107",
  "Đường đến Rājagaha",
  "Người chỉ đường",
  "Hai khách hỏi đường đến thành. Bạn chỉ cùng một lối, nhưng một người cứ đi theo tiếng trống ở hướng khác.",
  "Xem lại dấu đường",
  "Các mốc đều rõ đến tận ngã rẽ.",
  "Tìm người đi lạc",
  "Anh nhớ lời chỉ nhưng chưa từng thử đối chiếu với mốc đường.",
  "Bạn liên hệ chuyện này với việc tu học thế nào?",
  "Người chỉ đường giải thích từng bước, người học cần tự đi",
  "Chỉ cần nghe hết lộ trình là đã đến nơi",
  "Người khách trở lại mốc đầu rồi tự nhận ra ngã rẽ.",
  "Trời tối, người khách vẫn đứng tại ngã ba dù kể vanh vách đường đi.",
  "Kinh trình bày sự huấn luyện tuần tự và trách nhiệm thực hành của người được hướng dẫn.",
  "Điều gì trong bài bạn đã hiểu nhưng chưa thực hành?"
 ],
 [
  "mn24",
  "Chuyến xe tiếp sức",
  "Người coi trạm xe",
  "Một hành khách đến trạm đầu và hỏi “Đổi xe xong thì ta đến đích rồi sao?”",
  "Xem bản chỉ đường",
  "Sau trạm này vẫn còn nhiều chặng.",
  "Kiểm tra xe kế tiếp",
  "Ngựa mới đã sẵn sàng để đưa khách qua đoạn dốc.",
  "Bạn giải thích ý nghĩa của trạm thế nào?",
  "Mỗi trạm giúp đi tiếp đến mục đích của hành trình",
  "Mỗi trạm tự nó đã là đích cuối cùng",
  "Người khách lên xe tiếp theo và hiểu vì sao cần từng chặng.",
  "Khách dỡ hành lý quá sớm, khi thành còn ở xa.",
  "Trong cuộc đối thoại của hai vị tôn giả, bảy thanh tịnh được ví như những trạm xe hướng đến giải thoát không còn chấp thủ.",
  "Vì sao một chặng cần thiết vẫn chưa phải đích cuối?"
 ],
 [
  "ud8.3",
  "Ngọn đèn dầu",
  "Người chăm đèn ở Kỳ Viên",
  "Bạn vừa nghe bài tự thuyết về cái không sinh. Một người bạn nhìn đèn và hỏi liệu ngọn lửa cháy suốt đêm có phải vô vi.",
  "Xem bấc đèn",
  "Bấc đang ngắn dần.",
  "Xem bình dầu",
  "Để giữ lửa bạn đã phải châm thêm hai lần.",
  "Bạn đáp thế nào về một ngọn lửa được giữ rất lâu?",
  "Nó vẫn tùy thuộc vào dầu, bấc và nhiều duyên khác",
  "Nó thành vô vi khi cháy đủ lâu",
  "Hai bạn phân biệt thời gian kéo dài với sự phụ thuộc điều kiện.",
  "Khi dầu cạn, lửa tắt và hai bạn phải xét lại cách hiểu.",
  "Bài tự thuyết nói về cái không sinh, không bị tạo tác và khả năng thoát khỏi hữu vi. Đèn chỉ là ví dụ cho cái có điều kiện.",
  "Một trạng thái yên tĩnh kéo dài có đủ để gọi là vô vi không?"
 ],
 [
  "dn16",
  "Đêm dưới hàng cây sāla",
  "Cư sĩ ở Kusinārā",
  "Tin Đức Phật sắp viên tịch lan đến làng. Một người bạn lo rằng sau này ai cũng có thể tự nhận mình nhớ đúng lời dạy.",
  "Gặp người vừa nghe truyền lại",
  "Anh kể một lời dạy lạ và chỉ nêu danh tiếng người kể.",
  "Đến nơi các vị đang tụng đọc",
  "Bạn thấy họ cùng ghi nhớ và đối chiếu từng phần.",
  "Nếu nghe một lời được cho là Phật dạy, bạn sẽ làm gì?",
  "Ghi nhận cẩn thận rồi đối chiếu với Kinh và Luật",
  "Chấp nhận ngay vì người truyền rất được kính trọng",
  "Nhóm dành thời gian đối chiếu và đánh dấu điều còn chưa rõ.",
  "Hai bản kể khác nhau cùng được tin chỉ vì danh tiếng người kể.",
  "Bốn đại giáo pháp trong kinh hướng dẫn thẩm xét lời truyền bằng cách đối chiếu với Kinh và Luật. Lời dặn cuối nhấn mạnh sự không phóng dật.",
  "Sau hành trình này, bạn sẽ kiểm chứng một lời được gán cho Đức Phật thế nào?"
 ]
];
  const root='#/thoi-duc-phat';
  const href=id=>root+'?bai='+encodeURIComponent(id);
  const key='pochacco-library:hoc-phat:journey:v1';
  const get=id=>rows.find(r=>r[0]===id);
  const meta=id=>guideSteps.find(l=>l.id===id);
  let memory={},writable=true;
  function read(){
    if(!writable)return memory;
    try {
      const raw=JSON.parse(localStorage.getItem(key)||'{}');
      memory=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};
    } catch {writable=false;}
    return memory;
  }
  function save(data){
    memory=data;
    try {localStorage.setItem(key,JSON.stringify(data));}catch{writable=false;}
  }
  function state(data,id){
    const s=data[id]||{};
    const clue=[0,1].includes(s.clue)?s.clue:null;
    const answer=clue!==null&&[0,1].includes(s.answer)?s.answer:null;
    return {clue,answer,done:s.done===true,flip:s.flip===true};
  }
  const finished=data=>rows.filter(([id])=>state(data,id).done).length;
  const next=data=>rows.find(r=>r[0]===data.last&&state(data,r[0]).answer===null)||rows.find(r=>!state(data,r[0]).done)||rows[0];
  const art=i=>'<div class="hp-scene hp-'+['sun','night','leaf','bell'][i%4]+'" aria-hidden="true"><i></i><b></b><span></span></div>';
  const button=(action,n,label)=>'<button class="hp-button" type="button" data-action="journey-'+action+'" data-value="'+n+'">'+esc(label)+'</button>';
  const note='<p class="meta">Các vai, lời thoại và diễn biến do thư viện hư cấu để học theo kinh. Phần diễn giải dùng lời của người biên soạn.</p>';
  function promo(){
    const data=read();
    return '<a class="card j-promo" href="'+root+'">'+art(1)+'<div><p class="kicker">NHẬP VAI · '+finished(data)+'/30 BÀI</p><h2>Một thời Đức Phật</h2><p>Từ giếng làng Kesaputta đến rừng cây sāla. Nhập vai theo từng bài kinh và khám phá hệ quả của quyết định bạn đưa ra.</p><strong>Mở hành trình →</strong></div></a>';
  }
  function entry(id){
    const row=get(id);
    return row?'<a class="card j-entry" href="'+href(id)+'">Nhập vai theo bài kinh · '+esc(row[1])+' →</a>':'';
  }
  function index(data){
    const start=next(data),n=finished(data);
    return '<div class="page-head"><h1>Một thời Đức Phật</h1><p>30 câu chuyện theo lộ trình kinh. Mỗi bài đưa bạn vào một vai mới.</p></div>'+
      '<div class="card j-promo">'+art(0)+'<div><p class="kicker">'+n+' / 30 BÀI ĐÃ CHƠI</p>'+progressBar(n,30,'Tiến độ nhập vai')+'<h2>'+esc(start[1])+'</h2><p>'+esc(start[2])+'</p><a class="btn" href="'+href(start[0])+'">'+(state(data,start[0]).clue!==null?'Tiếp tục':n?'Bài tiếp theo':'Bắt đầu')+' →</a></div></div>'+note+
      guideStages.map(([name,lessons],i)=>'<section><h2>'+esc(name)+'</h2><div class="j-list">'+lessons.map(([id,title],j)=>{
        const r=get(id);if(!r)return '';
        const s=state(data,id);
        return '<a class="card" href="'+href(id)+'"><small>'+String(5*i+j+1).padStart(2,'0')+' · '+esc(canonCodeLabel(id))+(s.done?' · ✓ Đã chơi':s.clue!==null?' · Đang chơi':'')+'</small><strong>'+esc(r[1])+'</strong><span>'+esc(r[2])+'</span><small>'+esc(title)+'</small></a>';
      }).join('')+'</div></section>').join('');
  }
  function episode(r,data){
    const [id,title,role,intro]=r,i=rows.indexOf(r),l=meta(id),s=state(data,id);
    const end=s.answer!==null,first=s.clue===null;
    const choices=(type,offset,flip)=>'<div class="hp-options">'+(flip?[1,0]:[0,1]).map(k=>button(type,k,r[offset+k*(type==='look'?2:1)])).join('')+'</div>';
    const another=rows[i+1];
    const reading='<a class="text-button" href="'+esc(textHref(id))+'">'+esc(canonCodeLabel(id))+' · '+esc(l.title)+' ↗</a>';
    return '<nav class="hp-top"><a class="text-button" href="'+root+'">← 30 bài nhập vai</a><span class="meta">Bài '+(i+1)+' / 30 · '+esc(l.stage)+'</span></nav>'+
      '<article class="card hp-stage j-story">'+art(i)+'<header><p class="kicker">Bạn là '+esc(role.slice(0,1).toLowerCase()+role.slice(1))+'</p><h1>'+esc(title)+'</h1></header>'+
      '<p>'+esc(intro)+'</p>'+
      (first?'<h2>Bạn muốn tìm hiểu điều gì trước?</h2>'+choices('look',4,false):
        '<div class="hp-clue"><strong>'+esc(r[4+s.clue*2])+'</strong><p>'+esc(r[5+s.clue*2])+'</p></div>'+
        (end?'<p>Bạn chọn · '+esc(r[9+s.answer])+'</p><section class="hp-feedback"><h2>Chuyện sau đó</h2><p>'+esc(r[11+s.answer])+'</p></section>'+
          '<section class="j-meaning"><h2>Đọc lại ý kinh</h2><p>'+esc(r[13])+'</p>'+reading+'</section><p><strong>Tự hỏi</strong> · '+esc(r[14])+'</p>'+
          '<div class="hp-actions">'+button('revise',0,'Thử cách đáp khác')+button('reset',0,'Chơi từ đầu')+'<a class="btn" href="'+(another?href(another[0]):root)+'">'+(another?'Bài tiếp · '+esc(another[1]):'Về hành trình')+' →</a></div>':
          '<h2>'+esc(r[8])+'</h2>'+choices('answer',9,s.flip)+button('reset',0,'Quay lại quan sát')))+
      (!end?reading:'')+note+'</article>';
  }
  function page(id){
    const data=read(),r=get(id);
    return '<div class="hp-play j-wrap">'+(r?episode(r,data):index(data))+'<p class="meta">'+(writable?'Tiến độ nhập vai lưu riêng trên trình duyệt này.':'Trình duyệt chưa cho lưu. Tiến độ chỉ giữ trong lượt mở này.')+'</p></div>';
  }
  function choose(id,action,n){
    const data=read(),s=state(data,id);
    if(!get(id)||![0,1].includes(n))return;
    if(action==='look'&&s.clue===null){s.clue=n;s.flip=Math.random()<0.5;}
    else if(action==='answer'&&s.clue!==null&&s.answer===null){s.answer=n;s.done=true;}
    else if(action==='reset'){s.clue=null;s.answer=null;}
    else if(action==='revise'&&s.answer!==null)s.answer=null;
    else return;
    data[id]=s;data.last=id;save(data);
  }
  function click(action,value){
    const current=route();if(current.path!==root||!get(current.id))return;
    choose(current.id,action,Number(value));
    pageContent.innerHTML=page(current.id);
    const focus=pageContent.querySelector('.hp-feedback')||pageContent.querySelector('.hp-clue')||pageContent.querySelector('.j-story h1');
    if(focus){focus.tabIndex=-1;focus.focus({preventScroll:true});focus.scrollIntoView({block:'center'});}
  }
  return {page,click,promo,entry};
})();
