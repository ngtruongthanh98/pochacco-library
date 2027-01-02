'use strict';

// Tên quen gọi của các bài kinh, để tìm được khi không nhớ mã. Bài sát nghĩa nhất đứng trước.
const suttaNicknames = [
  [['chuyển pháp luân','bài pháp đầu tiên','trung đạo'],['sn56.11']],
  [['tứ diệu đế','tứ thánh đế','bốn sự thật','bốn thánh đế','tứ đế','khổ tập diệt đạo'],['sn56.11','mn141','mn9']],
  [['bát chánh đạo','bát chính đạo','tám chi đạo','thánh đạo tám ngành','tám chánh đạo'],['sn45.8','mn117','mn141','sn45.2']],
  [['thập nhị nhân duyên','mười hai nhân duyên','mười hai chi duyên khởi','duyên khởi','lý duyên khởi'],['sn12.2','sn12.1','dn15','mn38']],
  [['vô ngã tướng','vô ngã tưởng'],['sn22.59']],
  [['lửa','lửa cháy','bốc cháy','lửa thiêu'],['sn35.28']],
  [['tứ niệm xứ','bốn niệm xứ','đại niệm xứ','niệm xứ'],['mn10','dn22']],
  [['niệm hơi thở','quán niệm hơi thở','hơi thở','anapanasati'],['mn118','mn62']],
  [['niệm thân','thân hành niệm'],['mn119']],
  [['từ bi','lòng từ','tâm từ','từ tâm','metta','rải tâm từ'],['snp1.8','kp9','an11.15']],
  [['tứ vô lượng tâm','bốn vô lượng tâm','từ bi hỷ xả'],['dn13','an4.125']],
  [['hạnh phúc','điềm lành','mangala'],['snp2.4','kp5']],
  [['châu báu','tam bảo'],['snp2.1','kp6']],
  [['kalama','hoài nghi','đừng vội tin'],['an3.65']],
  [['thiện sinh','lễ sáu phương','lạy sáu phương','sáu phương'],['dn31']],
  [['đại bát niết bàn','phật nhập diệt','những ngày cuối'],['dn16']],
  [['sa môn quả','quả của sa môn'],['dn2']],
  [['phạm võng','sáu mươi hai tà kiến'],['dn1']],
  [['chánh kiến','chánh tri kiến'],['mn9','sn12.15','mn117']],
  [['nghiệp','nghiệp báo','luật nhân quả','nhân quả'],['mn135','mn136','an6.63']],
  [['niết bàn'],['ud8.3']],
  [['ngũ uẩn','năm uẩn'],['sn22.48','sn22.59','sn22.95']],
  [['sáu căn','lục căn','sáu xứ'],['mn148','sn35.28']],
  [['thất giác chi','bảy giác chi'],['sn46.1','sn46.53']],
  [['hai mũi tên','mũi tên thứ hai'],['sn36.6']],
  [['mũi tên độc','tên độc'],['mn63']],
  [['chiếc bè','rắn nước','bắt rắn'],['mn22']],
  [['rùa mù'],['sn56.47','sn56.48']],
  [['nắm lá','lá trong tay'],['sn56.31']],
  [['người mù sờ voi','mù sờ voi'],['ud6.4']],
  [['bọt nước'],['sn22.95']],
  [['tê ngưu','tê giác'],['snp1.3']],
  [['nhất dạ hiền giả','sống trong hiện tại','giây phút hiện tại'],['mn131']],
  [['vô não','angulimala'],['mn86','thag16.8']],
  [['hạt cải','kisagotami'],['thi-ap22','thig10.1']],
  [['ngũ giới','năm giới'],['an8.39','an5.179']],
  [['bát quan trai','tám giới','trai giới','bố tát'],['an8.41','an8.43']],
  [['bảy hạng vợ','bảy loại vợ'],['an7.63']],
  [['bạn lành','thiện hữu'],['sn45.2']],
  [['suy xét hằng ngày','năm điều quán tưởng'],['an5.57']],
  [['ruộng phước','cúng dường'],['mn142']],
  [['la hầu la'],['mn61','mn62']],
];

// Lộ trình ba mươi bài. Thứ tự do Claude đề xuất, đi từ đời sống tới giải thoát.
const guideStages = [
  ['Sống cho lành',[
    ['an3.65','Kinh Kālāma','Cách xét một lời dạy trước khi tin.'],
    ['snp2.4','Kinh Điềm Lành','Ba mươi tám điều đem phúc lành trong đời thường.'],
    ['dn31','Kinh Giáo thọ Thi-ca-la-việt','Bổn phận của người tại gia theo sáu phương.'],
    ['an8.54','Kinh Dīghajāṇu','Bốn điều cho đời này, bốn điều cho đời sau.'],
    ['mn61','Kinh Giáo giới La-hầu-la','Nói thật, và xét mình trước, trong, sau khi làm.'],
  ]],
  ['Nền giáo lý',[
    ['sn56.11','Kinh Chuyển Pháp Luân','Trung đạo và Tứ đế, bài pháp đầu tiên.'],
    ['mn141','Kinh Phân biệt về Sự thật','Ngài Sāriputta giảng rộng từng sự thật.'],
    ['sn22.59','Kinh Vô Ngã Tướng','Vì sao năm uẩn không phải là tôi, của tôi.'],
    ['sn35.28','Kinh Lửa Cháy','Sáu căn đang cháy vì tham, sân, si.'],
    ['mn9','Kinh Chánh Tri Kiến','Nhiều cửa vào cùng một cái thấy đúng.'],
  ]],
  ['Duyên khởi và nghiệp',[
    ['sn12.2','Kinh Phân Biệt duyên khởi','Định nghĩa từng chi trong mười hai chi.'],
    ['sn12.15','Kinh Kaccānagotta','Chánh kiến tránh hai cực có và không.'],
    ['mn38','Đại kinh Đoạn Tận Ái','Thức do duyên sinh, không phải cái chạy từ đời này sang đời khác.'],
    ['mn135','Tiểu kinh Nghiệp Phân Biệt','Vì sao người sinh ra khác nhau.'],
    ['an6.63','Kinh Quyết Trạch','Câu gốc về nghiệp: Ta nói tư là nghiệp.'],
  ]],
  ['Uẩn, thọ và sáu xứ',[
    ['sn22.95','Kinh Bọt Nước','Năm ví dụ cho năm uẩn.'],
    ['sn36.6','Kinh Mũi Tên','Thân đau không cần kéo theo tâm đau.'],
    ['mn148','Kinh Sáu Sáu','Sáu nhóm sáu và cách thấy vô ngã.'],
    ['sn35.95','Kinh Mālukyaputta','Trong thấy chỉ là thấy.'],
    ['mn22','Kinh Ví Dụ Con Rắn','Học pháp cho đúng cách, và chiếc bè qua sông.'],
  ]],
  ['Tu tập',[
    ['mn19','Kinh Song Tầm','Chia ý nghĩ thành hai loại để bỏ và để nuôi.'],
    ['snp1.8','Kinh Lòng Từ','Nền tảng và cách trải tâm từ.'],
    ['mn10','Kinh Niệm Xứ','Bốn chỗ đặt niệm.'],
    ['mn118','Kinh Quán Niệm Hơi Thở','Mười sáu bước hơi thở.'],
    ['sn46.53','Kinh Lửa về giác chi','Khi nào nên sách tấn, khi nào nên lắng dịu.'],
  ]],
  ['Con đường tới giải thoát',[
    ['sn45.8','Kinh Phân Tích đạo','Định nghĩa tám chi của Bát chánh đạo.'],
    ['mn107','Kinh Gaṇaka Moggallāna','Đường tu có thứ lớp, Phật là người chỉ đường.'],
    ['mn24','Kinh Trạm Xe','Bảy chặng thanh tịnh, khung sườn của Thanh Tịnh Đạo.'],
    ['ud8.3','Phật tự thuyết về Niết-bàn','Có cái không sinh, không bị làm ra.'],
    ['dn16','Kinh Đại Bát-Niết-Bàn','Những tháng cuối và lời dặn sau cùng.'],
  ]],
];
const guideSteps = guideStages.flatMap(([stage,items])=>items.map(([id,title,why])=>({id,title,why,stage})));

// Số mục trong từng bộ, để hiện tiến độ mà không phải tải mục lục. Kiểm trong hocPhatTimKinh.test.ts.
const canonTotals = {
  'truong-bo':34, 'trung-bo':152, 'tuong-ung-bo':1819, 'tang-chi-bo':1408, 'tieu-bo':2351,
  'phan-tich-gioi':347, 'hop-phan':22, 'tap-yeu':51,
  'phap-tu':21, 'phan-tich':18, 'chat-ngu':19, 'nhan-che-dinh':20, 'ngu-tong':219, 'song-doi':77, 'vi-tri':728,
  'thanh-tinh-dao':174, 'dai-phat-su':138,
};
const canonFamilies = {dn:'truong-bo',mn:'trung-bo',sn:'tuong-ung-bo',an:'tang-chi-bo',ds:'phap-tu',vb:'phan-tich',dt:'chat-ngu',
  pp:'nhan-che-dinh',kv:'ngu-tong',ya:'song-doi',patthana:'vi-tri',vism:'thanh-tinh-dao',dps:'dai-phat-su'};
function sectionOfText(id) {
  if (id.startsWith('pli-tv-')) return id.startsWith('pli-tv-kd') ? 'hop-phan' : id.startsWith('pli-tv-pvr') ? 'tap-yeu' : 'phan-tich-gioi';
  return canonFamilies[id.match(/^([a-z]+)\d/)?.[1]] || 'tieu-bo';
}
function readingCounts(suttas) {
  const counts = {};
  for (const [id,item] of Object.entries(suttas)) if (item?.done) counts[sectionOfText(id)] = (counts[sectionOfText(id)] || 0)+1;
  return counts;
}

// ---------- Xếp hạng khi tìm ----------

const foldText = value => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[đð]/g,'d');
const spaced = value => ' '+value.replace(/[^\p{L}\p{N}]+/gu,' ').trim()+' ';
const plainText = value => spaced(value.toLowerCase().normalize('NFC').replace(/ð/g,'đ'));
function parseSearch(text) {
  let plain = plainText(text).trim();
  // "kinh từ bi", "metta sutta": bỏ chữ chỉ thể loại để còn lại tên bài.
  plain = plain.replace(/^kinh (?=\S)/,'').replace(/ (?:sutta|kinh)$/,'');
  const fold = spaced(foldText(plain)).trim();
  const nicknames = new Map();
  suttaNicknames.forEach(([names,ids])=>{
    const hit = names.some(name=>name === plain || name === fold || (plain === fold && spaced(foldText(name)).trim() === fold));
    if (hit) ids.forEach((id,index)=>{ if (!nicknames.has(id)) nicknames.set(id,index); });
  });
  return {plain, fold, marked:plain !== fold, words:plain.split(' ').filter(Boolean), foldWords:fold.split(' ').filter(Boolean), nicknames};
}
/** 0 là không khớp. Người gõ có dấu thì bài khớp đúng dấu đứng trước, để "hạt cải" không ra "cái". */
function rankText(search, id, label, gist) {
  const {plain,fold,marked,words,foldWords,nicknames} = search;
  if (!fold) return 0;
  if (nicknames.has(id)) return 100-nicknames.get(id);
  const inPlain = phrase => label.plain.includes(phrase);
  if (marked && inPlain(' '+plain+' ')) return 80;
  if (!marked && label.fold.includes(' '+fold+' ')) return 80;
  if (marked && words.every(word=>inPlain(' '+word))) return 70;
  if (!marked && foldWords.every(word=>label.fold.includes(' '+word))) return 70;
  if (gist && fold.length > 2) {
    if (marked ? gist.plain.includes(' '+plain+' ') : fold.length > 3 && gist.fold.includes(' '+fold+' ')) return 60;
  }
  if (fold.length > 3 && label.fold.replaceAll(' ','').includes(fold.replaceAll(' ',''))) return marked ? 20 : 50;
  if (gist && words.length > 1 && (marked ? words.every(word=>gist.plain.includes(' '+word+' ')) : foldWords.every(word=>gist.fold.includes(' '+word+' ')))) return 30;
  return 0;
}
