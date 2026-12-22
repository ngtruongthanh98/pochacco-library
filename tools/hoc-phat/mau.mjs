// Tóm tắt dựng theo khuôn cho những phần văn bản có cấu trúc lặp lại đều đặn.
const cap = s => s.charAt(0).toUpperCase() + s.slice(1)

const offences = {
  pj: ['Bất cộng trụ (pārājika)', 'Phạm đủ các chi phần > Mất tư cách xuất gia ngay lúc phạm > Không thể tu lên bậc trên trở lại trong đời này'],
  ss: ['Tăng tàng (saṅghādisesa)', 'Trình bày với Tăng > Nếu đã che giấu: chịu parivāsa đủ số ngày giấu > Hành mānatta sáu đêm > Tăng từ hai mươi vị giải tội'],
  ay: ['Bất định (aniyata)', 'Nữ cư sĩ đáng tin tố giác > Hỏi vị tỳ-khưu > Xử theo tội vị ấy thừa nhận'],
  np: ['Ưng xả đối trị (nissaggiya pācittiya)', 'Xả bỏ vật ấy đến Tăng, nhóm hay một vị > Sám hối > Phần lớn trường hợp vật được trao lại'],
  pc: ['Ưng đối trị (pācittiya)', 'Nhận biết lỗi > Sám hối với một vị khác > Thu thúc về sau'],
  pd: ['Ưng phát lộ (pāṭidesanīya)', 'Đọc lời thú nhận đã quy định > Thu thúc về sau'],
  sk: ['Ưng học pháp (sekhiya)', 'Điều nên tập cho thuần > Cố ý xem thường: tội tác ác (dukkaṭa) > Sám hối'],
}
const nunSs = 'Trình bày với Tăng > Hành mānatta nửa tháng trước cả hai Tăng, dù có giấu hay không > Mỗi bên hai mươi vị giải tội'

export function rule(id, text) {
  const nun = id.includes('-bi-')
  const kind = id.split('-vb-')[1].slice(0, 2)
  if (kind === 'as') return [text, [
    '> Tranh tụng được dàn xếp | Có tranh tụng > Đủ mặt các bên, Pháp và Luật > Chọn cách hợp với loại tranh tụng > Tăng hòa hợp',
    ': Bảy cách dàn xếp | Trực tiếp = có mặt đủ các bên; xác nhận nhớ rõ; xác nhận hết điên cuồng | Theo lời và số người = theo sự thú nhận; theo số đông | Khác = án gạn hỏi; như lấy cỏ che',
  ], [['adhikaraṇasamatha', 'dàn xếp tranh tụng']]]
  const [name, steps] = offences[kind]
  const remedy = nun && kind === 'ss' ? nunSs : steps
  const who = nun ? 'tỳ-khưu-ni' : 'tỳ-khưu'
  const flow = kind === 'sk'
    ? `> Điều học này | ${remedy}`
    : `> Nếu phạm | ${name} > ${remedy}`
  return [`${kind === 'sk' ? 'Điều tập' : 'Điều cấm'} cho ${who}: ${text}`, [flow], [[name.match(/\((.+)\)/)[1], name.replace(/ \(.+/, '').toLowerCase()]]]
}

export function controversy(text) {
  const m = text.match(/^(.*?[.?”"]) ((?:Bên Theravāda bác|Bác|Phân định|Phần này)[^:]*?)(?:: (.+)|\.?)$/)
  const claim = m ? m[1].replace(/\.$/, '') : text
  const reply = m ? cap(m[3] || m[2]) : ''
  return [text.replace(/^/, 'Điểm tranh luận: '), reply ? [`vs Hai bên | Luận điểm được nêu = ${claim.replaceAll(';', ',')} | Bên Theravāda đáp = ${reply.replaceAll(';', ',')}`] : [], [['kathā', 'cuộc luận bàn']]]
}

const yamakaTopic = {
  1: ['căn (gốc)', 'Pháp thiện nào cũng là gốc thiện phải không?', 'Gốc thiện nào cũng là pháp thiện phải không?', ['mūla', 'gốc, căn']],
  2: ['năm uẩn', 'Là sắc thì là sắc uẩn phải không?', 'Là sắc uẩn thì là sắc phải không?', ['khandha', 'uẩn']],
  3: ['mười hai xứ', 'Là nhãn thì là nhãn xứ phải không?', 'Là nhãn xứ thì là nhãn phải không?', ['āyatana', 'xứ']],
  4: ['mười tám giới', 'Là nhãn thì là nhãn giới phải không?', 'Là nhãn giới thì là nhãn phải không?', ['dhātu', 'giới']],
  5: ['bốn đế', 'Là khổ thì là khổ đế phải không?', 'Là khổ đế thì là khổ phải không?', ['sacca', 'đế']],
  6: ['ba hành (thân, khẩu, tâm hành)', 'Là thân thì là thân hành phải không?', 'Là thân hành thì là thân phải không?', ['saṅkhāra', 'hành']],
  7: ['bảy tùy miên', 'Ai còn dục ái tùy miên thì còn sân tùy miên phải không?', 'Ai còn sân tùy miên thì còn dục ái tùy miên phải không?', ['anusaya', 'tùy miên, phiền não ngủ ngầm']],
  8: ['tâm', 'Tâm của ai đang sinh, chưa diệt, thì tâm người ấy sẽ diệt, không sinh nữa phải không?', 'Tâm của ai sẽ diệt, không sinh nữa, thì tâm người ấy đang sinh, chưa diệt phải không?', ['citta', 'tâm']],
  9: ['pháp thiện, bất thiện, vô ký', 'Là thiện thì là pháp thiện phải không?', 'Là pháp thiện thì là thiện phải không?', ['dhamma', 'pháp']],
  10: ['hai mươi hai quyền', 'Là nhãn thì là nhãn quyền phải không?', 'Là nhãn quyền thì là nhãn phải không?', ['indriya', 'quyền']],
}
const yamakaPart = {
  'Mūlavārauddesa': 'nêu mẫu câu hỏi về gốc của pháp thiện, bất thiện, vô ký và danh pháp',
  'Hetuvārādiuddesa': 'nêu lại cùng mẫu câu hỏi, thay chữ "gốc" bằng các từ đồng nghĩa như nhân, duyên, tập khởi',
  'Mūlavāraniddesa': 'trả lời các câu hỏi về gốc của pháp thiện, bất thiện, vô ký và danh pháp',
  'Hetuvārādiniddesa': 'trả lời các câu hỏi dùng từ đồng nghĩa của "gốc"',
  'Paṇṇattivārauddesa': 'nêu câu hỏi về tên gọi: tên này và pháp này có trùng khít nhau không',
  'Paṇṇattivāraniddesa': 'trả lời câu hỏi về tên gọi, phân rõ chỗ trùng và chỗ không trùng',
  'Uppādavāra': 'hỏi về sự sinh: pháp này đang, đã hay sẽ sinh thì pháp kia có sinh không',
  'Nirodhavāra': 'hỏi về sự diệt: pháp này diệt thì pháp kia có diệt không',
  'Uppādanirodhavāra': 'hỏi chung sinh và diệt: pháp này sinh thì pháp kia có diệt không',
  'Paccuppannavāra': 'hỏi về sự sinh ở hiện tại, theo người, theo cõi, theo cả hai',
  'Atītavāra': 'hỏi về sự sinh ở quá khứ, theo người, theo cõi, theo cả hai',
  'Anāgatavāra': 'hỏi về sự sinh ở vị lai, theo người, theo cõi, theo cả hai',
  'Paccuppannātītavāra': 'so hiện tại với quá khứ',
  'Paccuppannānāgatavāra': 'so hiện tại với vị lai',
  'Atītānāgatavāra': 'so quá khứ với vị lai',
  'Pariññāvāra': 'hỏi về sự biết khắp: ai đang, đã, sẽ biết khắp pháp này thì có biết khắp pháp kia không',
  'Bhāvanāvāra': 'hỏi về sự tu tập pháp thiện và đoạn trừ pháp bất thiện',
  'Uppattiṭṭhānavāra': 'chỉ rõ mỗi tùy miên ngủ ngầm ở đâu, nơi thọ nào, cõi nào',
  'Anusayavāra': 'hỏi về sự ngủ ngầm: còn tùy miên này thì có còn tùy miên kia không',
  'Sānusayavāra': 'hỏi về người còn mang tùy miên',
  'Pajahanavāra': 'hỏi về sự đang đoạn trừ tùy miên ở từng thánh đạo',
  'Pahīnavāra': 'hỏi về tùy miên đã đoạn trừ xong',
  'Uppajjanavāra': 'hỏi về sự khởi lên của tùy miên',
  'Dhātupucchāvāra': 'hỏi: chết ở cõi này, sinh sang cõi kia thì còn bao nhiêu tùy miên',
  'Dhātuvisajjanāvāra': 'trả lời câu hỏi về số tùy miên khi chết ở cõi này, sinh sang cõi kia',
  'Suddhacittasāmañña': 'hỏi về tâm nói chung: đang sinh, đang diệt, đã qua',
  'Suttantacittamissakavisesa': 'hỏi theo các loại tâm nêu trong Kinh, như tâm có tham, tâm lìa tham',
  'Abhidhammacittamissakavisesa': 'hỏi theo các loại tâm của Abhidhamma, như tâm thiện, tâm bất thiện',
}
export function yamaka(entry) {
  const n = Number(entry[5].slice(2))
  const [topic, a, b, term] = yamakaTopic[n]
  const part = yamakaPart[entry[2]]
  if (!part) throw new Error('Song đối: thiếu khuôn cho ' + entry[2])
  const uddesa = n === 8 && /^ya8\.1/.test(entry[0]) ? ' (phần nêu câu hỏi)' : n === 8 ? ' (phần trả lời)' : ''
  return [`Phần này của Song đối về ${topic} ${part}${uddesa}. Hỏi xuôi rồi hỏi ngược giúp thấy hai khái niệm trùng nhau hoàn toàn, một phần hay không trùng.`,
    [`> Cách hỏi song đối, ví dụ của chương | Hỏi xuôi: ${a} > Hỏi ngược: ${b} > Đáp: đúng, đúng một phần, hoặc không`],
    [['yamaka', 'song đối, cặp câu hỏi'], term]]
}

const tika = {
  Kusala: ['nhóm ba thiện', 'pháp thiện; pháp bất thiện; pháp vô ký'],
  Vedanā: ['nhóm ba thọ', 'pháp tương ưng lạc thọ; pháp tương ưng khổ thọ; pháp tương ưng thọ không khổ không lạc'],
  Vipāka: ['nhóm ba quả', 'pháp quả; pháp có nhân sinh quả; pháp không phải quả cũng không có nhân sinh quả'],
  Upādinna: ['nhóm ba thủ', 'do thủ mà thành và là cảnh của thủ; không do thủ mà là cảnh của thủ; không do thủ, không là cảnh của thủ'],
  Saṁkiliṭṭha: ['nhóm ba phiền toái', 'phiền toái và là cảnh của phiền não; không phiền toái mà là cảnh của phiền não; không phiền toái, không là cảnh của phiền não'],
  Vitakka: ['nhóm ba tầm', 'có tầm có tứ; không tầm có tứ; không tầm không tứ'],
  Pīti: ['nhóm ba hỷ', 'đồng sinh với hỷ; đồng sinh với lạc; đồng sinh với xả'],
  Dassanenapahātabba: ['nhóm ba kiến', 'do sơ đạo tuyệt trừ; do ba đạo cao tuyệt trừ; không do sơ đạo và ba đạo cao tuyệt trừ'],
  Dassanenapahātabbahetuka: ['nhóm ba hữu nhân kiến', 'có nhân do sơ đạo tuyệt trừ; có nhân do ba đạo cao tuyệt trừ; không có nhân do các đạo tuyệt trừ'],
  Ācayagāmi: ['nhóm ba nhân sinh tử', 'pháp đưa đến sinh tử; pháp đưa đến Niết-bàn; pháp không đưa đến cả hai'],
  Sekkha: ['nhóm ba hữu học', 'pháp hữu học; pháp vô học; pháp không phải hữu học hay vô học'],
  Paritta: ['nhóm ba hy thiểu', 'pháp hy thiểu (dục giới); pháp đáo đại (sắc, vô sắc giới); pháp vô lượng (siêu thế)'],
  Parittārammaṇa: ['nhóm ba biết cảnh hy thiểu', 'biết cảnh hy thiểu; biết cảnh đáo đại; biết cảnh vô lượng'],
  Hīna: ['nhóm ba ty hạ', 'pháp ty hạ; pháp trung bình; pháp tinh lương'],
  Micchattaniyata: ['nhóm ba tà', 'pháp tà cho quả nhất định; pháp chánh cho quả nhất định; pháp bất định'],
  Maggārammaṇa: ['nhóm ba cảnh là đạo', 'có đạo là cảnh; có đạo là nhân; có đạo là trưởng'],
  Uppanna: ['nhóm ba sinh tồn', 'pháp đã sinh; pháp chưa sinh; pháp sẽ sinh'],
  Atīta: ['nhóm ba quá khứ', 'pháp quá khứ; pháp vị lai; pháp hiện tại'],
  Atītārammaṇa: ['nhóm ba biết cảnh quá khứ', 'biết cảnh quá khứ; biết cảnh vị lai; biết cảnh hiện tại'],
  Ajjhatta: ['nhóm ba nội phần', 'pháp nội phần; pháp ngoại phần; pháp vừa nội phần vừa ngoại phần'],
  Ajjhattārammaṇa: ['nhóm ba biết cảnh nội phần', 'biết cảnh nội phần; biết cảnh ngoại phần; biết cảnh nội và ngoại phần'],
  Sanidassanasappaṭigha: ['nhóm ba thấy được', 'thấy được và đối chiếu; không thấy được mà đối chiếu; không thấy được, không đối chiếu'],
}
Object.assign(tika, { Dassana: tika.Dassanenapahātabba, Dassanahetu: tika.Dassanenapahātabbahetuka, Micchatta: tika.Micchattaniyata, Sanidassana: tika.Sanidassanasappaṭigha, Ācayagāma: tika.Ācayagāmi })

const pair = (a, b = 'phi ' + a) => [`nhóm hai ${a}`, `pháp ${a}; pháp ${b}`]
const both = (a, b) => [`nhóm hai ${a} và ${b}`, `pháp ${a} và ${b}; pháp ${b} mà phi ${a}`]
const duka = {
  Hetu: pair('nhân'), Sahetuka: pair('hữu nhân', 'vô nhân'), Hetusampayutta: pair('tương ưng nhân', 'bất tương ưng nhân'),
  Hetusahetuka: both('nhân', 'hữu nhân'), Hetuhetusampayutta: both('nhân', 'tương ưng nhân'),
  Nahetusahetuka: ['nhóm hai phi nhân hữu nhân', 'pháp phi nhân mà hữu nhân; pháp phi nhân và vô nhân'],
  Sappaccaya: pair('hữu duyên', 'vô duyên'), Saṅkhata: pair('hữu vi', 'vô vi'), Sanidassana: pair('thấy được', 'không thấy được'),
  Sappaṭigha: pair('đối chiếu', 'không đối chiếu'), Rūpī: pair('sắc'), Lokiya: pair('thế gian', 'siêu thế'),
  Kenaciviññeyya: ['nhóm hai có tâm biết được', 'pháp có tâm biết được; pháp có tâm không biết được'],
  Āsava: pair('lậu'), Sāsava: pair('cảnh lậu', 'phi cảnh lậu'), Āsavasampayutta: pair('tương ưng lậu', 'bất tương ưng lậu'),
  Āsavasāsava: both('lậu', 'cảnh lậu'), Āsavaāsavasampayutta: both('lậu', 'tương ưng lậu'),
  Āsavavippayuttasāsava: ['nhóm hai bất tương ưng lậu, cảnh lậu', 'bất tương ưng lậu mà là cảnh lậu; bất tương ưng lậu và phi cảnh lậu'],
  Saññojana: pair('kiết'), Saññojaniya: pair('cảnh kiết', 'phi cảnh kiết'), Saññojanasampayutta: pair('tương ưng kiết', 'bất tương ưng kiết'),
  Saññojanasaññojaniya: both('kiết', 'cảnh kiết'), Saññojanasaññojanasampayutta: both('kiết', 'tương ưng kiết'),
  Saññojanavippayuttasaññojaniya: ['nhóm hai bất tương ưng kiết, cảnh kiết', 'bất tương ưng kiết mà là cảnh kiết; bất tương ưng kiết và phi cảnh kiết'],
  Gantha: pair('phược'), Ganthaniya: pair('cảnh phược', 'phi cảnh phược'), Ganthasampayutta: pair('tương ưng phược', 'bất tương ưng phược'),
  Ganthaganthaniya: both('phược', 'cảnh phược'), Ganthaganthasampayutta: both('phược', 'tương ưng phược'),
  Ganthavippayuttaganthaniya: ['nhóm hai bất tương ưng phược, cảnh phược', 'bất tương ưng phược mà là cảnh phược; bất tương ưng phược và phi cảnh phược'],
  Upādāna: pair('thủ'), Nīvaraṇa: pair('triền cái'),
  Ogha: pair('bộc'), Parāmāsa: pair('khinh thị'), Sārammaṇa: pair('biết cảnh', 'không biết cảnh'), Citta: pair('tâm'), Cetasika: pair('sở hữu tâm'),
  Cittasampayutta: pair('tương ưng tâm', 'bất tương ưng tâm'), Cittasaṁsaṭṭha: pair('hòa với tâm', 'không hòa với tâm'),
  Cittasamuṭṭhāna: pair('do tâm sinh', 'không do tâm sinh'), Cittasahabhū: pair('đồng sinh tồn với tâm', 'không đồng sinh tồn với tâm'),
  Cittānuparivatti: pair('tùng chuyển theo tâm', 'không tùng chuyển theo tâm'),
  Cittasaṁsaṭṭhasamuṭṭhāna: pair('hòa và do tâm sinh', 'không hòa và không do tâm sinh'),
  Cittasaṁsaṭṭhasamuṭṭhānasahabhū: pair('hòa, do tâm sinh, đồng sinh tồn với tâm', 'không như vậy'),
  Cittasaṁsaṭṭhasamuṭṭhānānuparivatti: pair('hòa, do tâm sinh, tùng chuyển theo tâm', 'không như vậy'),
  Ajjhattika: pair('nội', 'ngoại'), Upādā: pair('y sinh'), Upādinna: pair('do thủ mà thành', 'không do thủ mà thành'),
  Kilesa: pair('phiền não'), Saṁkilesika: pair('cảnh phiền não', 'phi cảnh phiền não'), Saṁkiliṭṭha: pair('phiền toái', 'không phiền toái'),
  Kilesasampayutta: pair('tương ưng phiền não', 'bất tương ưng phiền não'), Kilesasaṁkilesika: both('phiền não', 'cảnh phiền não'),
  Kilesasaṁkiliṭṭha: both('phiền não', 'phiền toái'), Kilesakilesasampayutta: both('phiền não', 'tương ưng phiền não'),
  Kilesavippayuttasaṁkilesika: ['nhóm hai bất tương ưng phiền não, cảnh phiền não', 'bất tương ưng phiền não mà là cảnh phiền não; bất tương ưng phiền não và phi cảnh phiền não'],
  Dassanenapahātabba: pair('sơ đạo tuyệt trừ', 'không do sơ đạo tuyệt trừ'), Bhāvanāyapahātabba: pair('ba đạo cao tuyệt trừ', 'không do ba đạo cao tuyệt trừ'),
  Dassanenapahātabbahetuka: pair('hữu nhân sơ đạo tuyệt trừ', 'không hữu nhân sơ đạo tuyệt trừ'),
  Bhāvanāyapahātabbahetuka: pair('hữu nhân ba đạo cao tuyệt trừ', 'không hữu nhân ba đạo cao tuyệt trừ'),
  Savitakka: pair('hữu tầm', 'vô tầm'), Savicāra: pair('hữu tứ', 'vô tứ'), Sappītika: pair('hữu hỷ', 'vô hỷ'),
  Pītisahagata: pair('đồng sinh hỷ', 'phi đồng sinh hỷ'), Sukhasahagata: pair('đồng sinh lạc', 'phi đồng sinh lạc'), Upekkhāsahagata: pair('đồng sinh xả', 'phi đồng sinh xả'),
  Kāmāvacara: pair('dục giới'), Rūpāvacara: pair('sắc giới'), Arūpāvacara: pair('vô sắc giới'), Pariyāpanna: pair('hệ thuộc ba cõi', 'không hệ thuộc'),
  Niyyānika: pair('đưa ra khỏi luân hồi', 'không đưa ra khỏi luân hồi'), Niyata: pair('cho quả nhất định', 'bất định'),
  Sauttara: pair('hữu thượng', 'vô thượng'), Saraṇa: pair('hữu tranh', 'vô tranh'),
  Dvigocchaka: ['hai cụm nhóm hai liền nhau', ''], Ajjhatta: pair('nội', 'ngoại'),
}
duka.Cittānuparivatta = duka.Cittānuparivatti

const cluster = {
  Hetu: ['cụm nhân', 'nhân; hữu nhân; tương ưng nhân; nhân và hữu nhân; nhân và tương ưng nhân; phi nhân hữu nhân'],
  Āsava: ['cụm lậu', 'lậu; cảnh lậu; tương ưng lậu; lậu và cảnh lậu; lậu và tương ưng lậu; bất tương ưng lậu mà cảnh lậu'],
  Saññojana: ['cụm kiết', 'kiết; cảnh kiết; tương ưng kiết và các kết hợp của chúng'],
  Gantha: ['cụm phược', 'phược; cảnh phược; tương ưng phược và các kết hợp của chúng'],
  Oghayoga: ['cụm bộc và cụm phối', 'bộc; cảnh bộc; phối; cảnh phối và các kết hợp của chúng'],
  Nīvaraṇa: ['cụm triền cái', 'triền cái; cảnh triền cái; tương ưng triền cái và các kết hợp của chúng'],
  Parāmāsa: ['cụm khinh thị', 'khinh thị; cảnh khinh thị; tương ưng khinh thị và các kết hợp của chúng'],
  Upādāna: ['cụm thủ', 'thủ; cảnh thủ; tương ưng thủ và các kết hợp của chúng'],
  Kilesa: ['cụm phiền não', 'phiền não; cảnh phiền não; phiền toái; tương ưng phiền não và các kết hợp của chúng'],
  Āsavaparāmāsa: ['các cụm từ lậu đến khinh thị', 'lậu; kiết; phược; bộc; phối; triền cái; khinh thị'],
  Āsavāsava: ['cụm lậu', 'lậu; cảnh lậu và các kết hợp của chúng'],
  Cha: ['sáu cụm phiền não', 'lậu; kiết; phược; bộc và phối; triền cái; khinh thị'],
  Dvi: ['hai cụm liền nhau', 'cụm thủ; cụm phiền não'],
}
const special = {
  'Cūḷantaraduka': ['nhóm hai đỉnh (nhỏ)', 'hữu duyên; hữu vi; thấy được; đối chiếu; sắc; thế gian; có tâm biết được'],
  'Mahantaraduka': ['nhóm hai đại đỉnh', 'biết cảnh; tâm; sở hữu tâm; tương ưng tâm; do tâm sinh; nội; y sinh; do thủ mà thành'],
  'Mahantaradukaupādānagocchaka': ['nhóm hai đại đỉnh và cụm thủ', 'biết cảnh; tâm; sở hữu tâm; nội; y sinh; thủ; cảnh thủ'],
  'Piṭṭhiduka': ['nhóm hai chót', 'sơ đạo tuyệt trừ; ba đạo cao tuyệt trừ; hữu tầm; hữu tứ; hữu hỷ; dục giới; sắc giới; vô sắc giới; hữu thượng; hữu tranh'],
  'Duka': ['các nhóm hai còn lại', 'mỗi nhóm hai của Mẫu đề nhị lần lượt được ghép vào'],
  'Tika': ['các nhóm ba', 'mỗi nhóm ba của Mẫu đề tam lần lượt được ghép vào'],
}
export function describePart(name) {
  let rest = name.trim(), many = false
  if (/ādi$/.test(rest) && !special[rest]) {
    many = true
    rest = rest.replace(/ikādi$/, 'ika').replace(/ādi$/, 'a')
  }
  if (rest === 'Saññojanādichagocchaka') return [...cluster.Cha]
  if (/tikadvaya$/.test(rest)) { const [title, items] = describePart(rest.replace(/dvaya$/, '')); return [title + ' và nhóm kế tiếp', items] }
  if (special[rest]) return withMore(special[rest], many)
  const parts = rest.split(' ')
  if (parts.length === 2) { // hai nhóm viết liền không có dấu phẩy
    const [a, b] = parts.map(describePart)
    return [`${a[0]} ghép với ${b[0]}`, `${a[1]}; ${b[1]}`]
  }
  let m
  if ((m = rest.match(/^(.+?)gocchaka(?:duka)?$/)) && cluster[m[1]]) return withMore(cluster[m[1]], many)
  if ((m = rest.match(/^(.+?)ttika$/)) && tika[m[1]]) return withMore(tika[m[1]], many)
  if ((m = rest.match(/^(.+?)tika$/)) && tika[m[1]]) return withMore(tika[m[1]], many)
  if ((m = rest.match(/^(.+?)duka$/)) && duka[m[1]]) return withMore(duka[m[1]], many)
  throw new Error('Vị trí: thiếu khuôn cho ' + name)
}
const withMore = ([title, items], many) => many ? [title + ' và các nhóm kế tiếp', items] : [title, items]

const shapes = ['nhóm ba', 'nhóm hai', 'nhóm hai ghép với nhóm ba', 'nhóm ba ghép với nhóm hai', 'nhóm ba ghép với nhóm ba', 'nhóm hai ghép với nhóm hai']
const ways = [
  ['thuận tùng', 'hỏi về pháp đúng như tên gọi, ví dụ "nương pháp thiện, pháp thiện sinh"'],
  ['đối lập', 'hỏi về pháp phủ định, ví dụ "nương pháp không phải thiện, pháp không phải thiện sinh"'],
  ['thuận tùng đối lập', 'bắt đầu bằng pháp khẳng định, kết bằng pháp phủ định, ví dụ "nương pháp thiện, pháp không phải thiện sinh"'],
  ['đối lập thuận tùng', 'bắt đầu bằng pháp phủ định, kết bằng pháp khẳng định, ví dụ "nương pháp không phải thiện, pháp thiện sinh"'],
]
const sevenParts = '> Bảy phần thường gặp trong mỗi nhóm | Liên quan (paṭicca) > Đồng sinh (sahajāta) > Trợ sinh (paccaya) > Y chỉ (nissaya) > Hòa hợp (saṁsaṭṭha) > Tương ưng (sampayutta) > Vấn đáp (pañhā)'
export function patthana(entry) {
  const book = Number(entry[5].slice(8)) - 1
  const [way, example] = ways[Math.floor(book / 6)]
  if (entry[2] === 'Nikkhepavāra') return [
    'Phần mở đầu của Bộ Vị Trí: nêu tên hai mươi bốn duyên, giải thích ngắn từng duyên (cái gì làm duyên cho cái gì) và chia các cách đặt câu hỏi dùng cho toàn bộ.',
    [': Hai mươi bốn duyên, gom cho dễ nhớ | Gốc và cảnh = nhân; cảnh; trưởng | Nối tiếp = vô gián; đẳng vô gián; tập hành; vô hữu; ly khứ | Cùng có mặt = câu sinh; hỗ tương; y chỉ; tương ưng; bất tương ưng; hiện hữu; bất ly | Trước và sau = tiền sinh; hậu sinh; thân y | Nuôi và làm chủ = nghiệp; quả; vật thực; quyền; thiền; đạo'],
    [['paccaya', 'duyên'], ['paṭṭhāna', 'vị trí, chỗ đứng của các duyên']]]
  const pieces = entry[2].split(/,\s*/).map(describePart)
  const names = pieces.map(p => p[0]).join(' ghép với ')
  const tree = ': Các pháp được đem hỏi | ' + pieces.map(([title, items]) => cap(title) + (items ? ' = ' + items : '')).join(' | ')
  return [`Đem hai mươi bốn duyên áp dụng cho ${names}, theo chiều ${way}. Chiều này ${example}. Thuộc phần ${shapes[book % 6]}.`,
    [tree, sevenParts], [['anuloma', 'thuận tùng'], ['paccanīya', 'đối lập']]]
}

const buddhas = [
  ['Dīpaṅkara', 'đạo sĩ Sumedha, nằm xuống bùn cho Phật và Tăng bước qua'], ['Koṇḍañña', 'vua Vijitāvī'], ['Maṅgala', 'Bà-la-môn Suruci'],
  ['Sumana', 'long vương Atula'], ['Revata', 'Bà-la-môn Atideva'], ['Sobhita', 'Bà-la-môn Sujāta'], ['Anomadassī', 'một dạ-xoa có nhiều thần lực'],
  ['Paduma', 'sư tử chúa'], ['Nārada', 'đạo sĩ bện tóc tu khổ hạnh'], ['Padumuttara', 'vị quan cai trị tên Jaṭila'], ['Sumedha', 'thanh niên Uttara'],
  ['Sujāta', 'vua Chuyển luân cai trị bốn châu'], ['Piyadassī', 'Bà-la-môn Kassapa'], ['Atthadassī', 'đạo sĩ Susīma'], ['Dhammadassī', 'Thiên chủ Sakka'],
  ['Siddhattha', 'đạo sĩ Maṅgala'], ['Tissa', 'vua Sujāta, bỏ ngôi đi tu'], ['Phussa', 'vua Vijitāvī, bỏ ngôi xuất gia'], ['Vipassī', 'long vương Atula'],
  ['Sikhī', 'vua Arindama'], ['Vessabhū', 'vua Sudassana'], ['Kakusandha', 'vua Khema'], ['Koṇāgamana', 'vua Pabbata'], ['Kassapa', 'thanh niên Jotipāla'],
]
export function chronicle(entry) {
  const n = Number(entry[0].slice(2))
  if (n === 1) return ['Đức Phật hóa hiện con đường kinh hành bằng ngọc giữa hư không trước dòng họ Sakya; Tôn giả Sāriputta hỏi về lúc Ngài phát nguyện, từ đó Ngài kể về các vị Phật.', [], []]
  if (n === 2) return ['Đạo sĩ Sumedha bỏ tài sản đi tu, gặp Đức Phật Dīpaṅkara, nằm xuống bùn làm cầu, phát nguyện thành Phật, được thọ ký và suy xét mười ba-la-mật.',
    ['> Lời nguyện đầu tiên | Bỏ tài sản, tu trong núi > Nghe tin Phật Dīpaṅkara đến > Trải thân trên bùn > Phát nguyện > Được thọ ký > Suy xét mười ba-la-mật',
      ': Mười ba-la-mật | Bố thí | Trì giới | Xuất ly | Trí tuệ | Tinh tấn | Nhẫn nại | Chân thật | Quyết định | Từ | Xả'], [['pāramī', 'ba-la-mật']]]
  if (n === 27) return ['Đức Phật Gotama tự nói về dòng họ, đời sống, việc giác ngộ, các đại đệ tử và tuổi thọ của mình.', [], []]
  if (n === 28) return ['Liệt kê thêm các vị Phật và số vị Phật ra đời trong mỗi kiếp, từ kiếp có Đức Phật Dīpaṅkara đến kiếp hiền này.', [], []]
  if (n === 29) return ['Kể việc chia xá-lợi của Đức Phật và nơi thờ các di vật của Ngài.', [], []]
  const [name, former] = buddhas[n - 3]
  return [`Chuyện Đức Phật ${name}, vị thứ ${n - 2} trong 25 vị Phật của tập này. Lúc ấy tiền thân Đức Phật Gotama là ${former}, cúng dường và được thọ ký sẽ thành Phật.`, [], []]
}

const parivara = {
  1: ['hỏi điều học được quy định ở đâu, do ai, về việc gì, nhờ ai mà truyền lại', 'Ở đâu > Do ai > Về việc gì > Có quy định thêm không > Thuộc nhóm nào > Ai truyền lại'],
  2: ['đếm khi vi phạm thì có thể phạm bao nhiêu loại tội, tùy mức độ', 'Bắt đầu làm: tội nhẹ > Làm gần xong: tội nặng hơn > Hoàn tất: đúng tội của điều học'],
  3: ['xét mỗi tội thuộc sự hư hỏng nào trong bốn sự hư hỏng', null, ': Bốn sự hư hỏng | Hư hỏng về giới = Bất cộng trụ; Tăng tàng | Hư hỏng về hạnh kiểm = các tội còn lại | Hư hỏng về quan điểm = tà kiến, cực đoan kiến | Hư hỏng về nuôi mạng = phạm do việc nuôi mạng'],
  4: ['xét mỗi tội được gom vào nhóm nào trong bảy nhóm tội', null, ': Bảy nhóm tội | Nặng = Bất cộng trụ; Tăng tàng | Còn lại = trọng tội (thullaccaya); ưng đối trị; ưng phát lộ; tác ác; ác khẩu'],
  5: ['xét mỗi tội sinh khởi từ thân, khẩu hay ý', null, ': Sáu nguồn sinh tội | Không có ý = thân; khẩu; thân và khẩu | Có ý = thân và ý; khẩu và ý; thân, khẩu và ý'],
  6: ['xét mỗi tội thuộc loại tranh tụng nào trong bốn loại', null, ': Bốn loại tranh tụng | Tranh cãi | Khiển trách | Phạm tội | Nhiệm vụ'],
  7: ['xét mỗi tội được giải quyết bằng cách nào trong bảy cách dàn xếp', null, ': Cách thường dùng cho tội | Hiện diện và tự thú nhận | Hiện diện và như cỏ che'],
  8: ['tổng kết sáu phần trước trong một lần hỏi đáp', 'Bao nhiêu tội > Hư hỏng nào > Nhóm tội nào > Nguồn sinh nào > Tranh tụng nào > Dàn xếp ra sao'],
}
const parivaraRest = {
  3: ['Tóm tắt bằng kệ mười ba nhóm nguồn sinh tội và điều học thuộc mỗi nhóm.', [parivara[5][2]]],
  4: ['Loạt câu hỏi "bao nhiêu" về tội, nhóm tội, nguồn sinh tội, tranh tụng, dàn xếp, lần lượt ghép với nhau.', ['> Mạch hỏi | Bao nhiêu tội > Bao nhiêu nhóm tội > Bao nhiêu nguồn sinh > Bao nhiêu gốc tranh cãi > Bao nhiêu cách dàn xếp']],
  5: ['Phân tích bốn loại tranh tụng và bảy cách dàn xếp: loại nào dùng cách nào, cách nào đi chung với cách nào.', [': Tranh tụng và cách dàn xếp | Tranh cãi = hiện diện; theo số đông | Khiển trách = hiện diện; ức niệm; bất si; gạn lỗi | Phạm tội = hiện diện; tự thú nhận; như cỏ che | Nhiệm vụ = hiện diện']],
  6: ['Hỏi trong mỗi chương của bộ Hợp phần có bao nhiêu loại tội.', []],
  7: ['Các đề tài Luật xếp theo số từ một đến mười một, giống cách của Tăng chi bộ.', ['> Cách xếp | Nhóm một > Nhóm hai > Nhóm ba > … > Nhóm mười một']],
  8: ['Hỏi đáp về phần đầu, phần giữa, phần cuối của lễ Uposatha, lễ Tự tứ và các hành sự khác.', ['> Mỗi hành sự có ba phần | Đầu: sự hòa hợp > Giữa: việc thực hiện > Cuối: hoàn tất']],
  9: ['Mười lý do Đức Phật chế định học giới.', [': Mười lý do | Vì Tăng = Tăng tốt đẹp; Tăng an lạc | Vì người = trấn áp kẻ ác; vị hiền thiện sống an lạc | Vì tu tập = ngăn lậu hoặc hiện tại; trừ lậu hoặc đời sau | Vì cư sĩ = người chưa tin có tin; người đã tin thêm tin | Vì giáo pháp = Chánh pháp tồn tại; hỗ trợ Luật']],
  10: ['Kệ hỏi đáp về các điều học: chế định ở bảy thành, bốn sự hư hỏng, những vật phải cắt, phải đập bỏ.', []],
  11: ['Phân tích thêm về bốn loại tranh tụng: gốc, duyên, việc khơi lại và cách dàn xếp.', [': Gốc của tranh cãi | Sáu gốc bất thiện = giận; gièm pha; ganh tị; lừa dối; ác dục; chấp chặt | Ba gốc = tham; sân; si, hoặc vô tham; vô sân; vô si']],
  12: ['Kệ về việc cáo tội: cáo tội để nhắc nhở, để vị kia giữ giới; người cáo tội phải đúng Pháp.', ['> Cáo tội đúng cách | Vì muốn vị ấy tốt lên > Đúng thời > Đúng sự thật > Lời nhẹ nhàng > Có lợi ích, với tâm từ']],
  13: ['Người xét xử nên hỏi thế nào, người cáo tội nên cư xử thế nào, và cái hại của người cáo tội vô cớ.', ['> Trình tự | Người cáo tội trình bày > Hỏi: thấy, nghe hay nghi? > Hỏi: việc gì, ở đâu, khi nào? > Nghe vị bị cáo > Xử theo Pháp và Luật']],
  14: ['Phần phụ về xung đột: tâm thái của vị bước vào Tăng để giải quyết tranh tụng.', ['> Vị xét xử | Tâm khiêm hạ như tấm vải lau > Biết chỗ ngồi > Không nói chuyện vô ích > Không thiên vị > Quyết theo Luật']],
  15: ['Phần chính về xung đột: những điều vị phát biểu giữa Tăng phải biết, và bốn sự thiên vị phải tránh.', [': Bốn sự thiên vị phải tránh | Vì thương | Vì ghét | Vì si mê | Vì sợ hãi']],
  16: ['Phân tích lễ Kaṭhina: thế nào là thành tựu, không thành tựu, và các duyên làm hết hiệu lực.', ['> Thành tựu Kaṭhina | Vải thanh tịnh > Làm xong y trong ngày > Tăng trao > Tuyên bố > Vị khác tùy hỷ']],
  17: ['Tôn giả Upāli hỏi, Đức Phật đáp bằng những nhóm năm điều: khi nào được sống tự lập, vị nào nên hay không nên làm việc của Tăng.', [': Vị đáng làm việc của Tăng, vài nhóm năm | Đức hạnh = thân, khẩu, mạng sống thanh tịnh; nghe nhiều; có trí | Hiểu Luật = biết tội; biết không tội; biết nhẹ, nặng; thuộc giới bổn']],
  18: ['Xét từng loại tội sinh khởi khi có tâm hay không có tâm, và cách thoát tội tương ứng.', [parivara[5][2]]],
  19: ['Sưu tập kệ hỏi đáp thứ hai về tội do thân, do khẩu, tội phải sám hối và các hành sự.', []],
  20: ['Những câu đố khó về Luật, khó đến mức làm người nghe "toát mồ hôi", bằng kệ.', ['> Cách học | Đọc câu đố > Tìm điều học liên quan > Tìm trường hợp ngoại lệ > Giải đáp']],
  21: ['Năm phẩm cuối: các loại hành sự của Tăng, thế nào là không hợp lệ; lý do Luật được chế định; các cách tổng hợp.', [': Bốn loại hành sự | Công bố | Đề nghị | Đề nghị và một lần tuyên ngôn | Đề nghị và ba lần tuyên ngôn']],
}
export function appendix(id) {
  const m = id.match(/^pli-tv-pvr(\d+)(?:\.(\d+))?$/)
  const main = Number(m[1])
  if (main <= 2) {
    const n = (Number(m[2]) - 1) % 8 + 1, repeat = Number(m[2]) > 8
    const [text, flow, tree] = parivara[n]
    return [`Phần này ${text}, áp dụng lần lượt cho giới bổn ${main === 1 ? 'tỳ-khưu' : 'tỳ-khưu-ni'}${repeat ? ', theo cách hỏi "do duyên hành vi ấy"' : ''}.`, [flow ? '> Mạch hỏi | ' + flow : tree], [['parivāra', 'tập yếu, phụ lục của Luật']]]
  }
  return [...parivaraRest[main], [['parivāra', 'tập yếu, phụ lục của Luật']]]
}

const chapterOf = { mnd: n => `snp4.${n}`, cnd: n => n === 1 ? 'snp5.1' : n === 3 || n === 21 ? 'snp5.18' : n === 4 || n === 22 ? 'snp5.19' : n === 23 ? 'snp1.3' : n >= 5 && n <= 20 ? `snp5.${n - 3}` : null }
export function niddesa(id, short) {
  const [, book, n] = id.match(/^(mnd|cnd)(\d+)$/)
  if (id === 'cnd2') return ['Kệ các câu hỏi của mười sáu thanh niên và câu đáp của Đức Phật, chép trước khi giảng từng bài.', [], []]
  const source = chapterOf[book](Number(n))
  const verse = book === 'cnd' && Number(n) <= 4
  const code = source.replace('snp', 'Snp ')
  return [(verse ? `Phần kệ của bài ${code}, đặt trước lời giảng. ` : `Giảng từng chữ của bài ${code}. `) + 'Nội dung bài gốc: ' + short.get(source), [], []]
}
