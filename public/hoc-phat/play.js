'use strict';

// Các đáp án đúng được đặt trước khi xáo trộn. Mỗi mục dẫn về bài đã học.
const phatPlay = (() => {
  const bank = [
    ['tam-tang','Một độc giả xếp Thanh Tịnh Đạo vào Tam tạng. Bạn chuyển sách sang đâu?','Luận giải hậu kinh điển','Tạng Luật','Tạng Vi diệu pháp','Thanh Tịnh Đạo là luận giải của Buddhaghosa.'],
    ['tang-kinh','Bạn tìm một bài kinh theo số lượng pháp được nêu. Nên tra bộ nào trước?','Tăng Chi Bộ','Trường Bộ','Trung Bộ','Tăng Chi Bộ sắp xếp theo số pháp. Trường Bộ và Trung Bộ phân theo độ dài.'],
    ['tang-luat','Bạn tra quy định về lễ Kaṭhina. Mục nào phù hợp nhất?','Hợp phần','Pháp Tụ','Nhân Chế Định','Hợp phần của Tạng Luật trình bày nhiều quy định về sinh hoạt Tăng đoàn.'],
    ['tu-de','Trong bốn thánh đế, nhiệm vụ đối với Đạo đế là gì?','Tu tập','Đoạn trừ','Chứng ngộ','Đạo cần được tu tập, Tập cần được đoạn trừ và Diệt cần được chứng ngộ.'],
    ['duyen-khoi','Trong cách liệt kê mười hai chi duyên khởi, chi nào nằm giữa xúc và ái?','Thọ','Thủ','Hữu','Đoạn này được trình bày theo thứ tự xúc, thọ, ái, thủ, hữu.'],
    ['ban-do','Bộ luận nào dùng các cặp câu hỏi để kiểm tra phạm vi thuật ngữ?','Song Đối','Ngữ Tông','Pháp Tụ','Yamaka dùng câu hỏi theo cặp để làm rõ phạm vi của từng khái niệm.'],
    ['bon-phap','Trong bốn pháp chân đế, pháp nào là vô vi?','Niết-bàn','Tâm sở','Sắc','Tâm, tâm sở và sắc đều là pháp hữu vi.'],
    ['tam','Từ 89 đến 121 tâm, nhóm nào được phân tích chi tiết hơn?','Tâm siêu thế','Tâm dục giới','Tâm vô sắc giới','Tám tâm siêu thế được triển khai thành 40 theo năm tầng thiền.'],
    ['tam-so','Trong 52 tâm sở, nhóm nào đi cùng mọi tâm?','7 biến hành','6 biệt cảnh','25 tịnh hảo','Bảy biến hành có mặt trong mọi tâm, gồm cả thọ và tưởng.'],
    ['thien-bat-thien','Chỉ biết một người đang vui, ta có thể kết luận điều gì về tính thiện của tâm?','Cần xét các tâm sở đi cùng','Chắc chắn thiện','Chắc chắn bất thiện','Cảm giác dễ chịu có thể đi với những động cơ rất khác nhau.'],
    ['cetana','Tâm sở nào chỉ chủ ý, còn gọi là tư?','Cetanā','Manasikāra','Vedanā','Cetanā là tư. Manasikāra là tác ý theo nghĩa hướng tâm đến cảnh, vedanā là thọ.'],
    ['sac','Khi sờ thấy mặt bàn cứng, đặc tính ấy minh họa đại nào?','Địa đại','Hỏa đại','Phong đại','Cứng và mềm là những đặc tính dùng để diễn giải địa đại.'],
    ['ngu-uan','Khi nghe tiếng chuông, nhĩ thức thuộc uẩn nào?','Thức uẩn','Thọ uẩn','Sắc uẩn','Nhĩ thức biết âm thanh. Cảm thọ đi cùng thuộc thọ uẩn.'],
    ['lo-tam','Trong lộ ngũ môn điển hình, chức năng nào ngay sau thức giác quan?','Tiếp thọ','Xác định','Tốc hành','Tiếp thọ đứng trước suy đạc và xác định trong mô hình này.'],
    ['y-mon','Chuông đã im từ hôm qua. Bạn đang nhớ lại âm thanh ấy qua cửa nào?','Ý môn','Nhĩ môn','Nhãn môn','Ký ức đang là đối tượng ý môn dù không có tiếng chuông hiện tại.'],
    ['canh-cua','Khi bạn nghe tiếng mưa, đâu là cảnh của nhĩ thức?','Âm thanh','Nhĩ căn','Sự ưa thích','Âm thanh là đối tượng được nghe. Nhĩ căn là sở y của nhĩ thức.'],
    ['nghiep','Theo mô hình tái sinh Theravāda, tâm nào thực hiện chức năng kết thúc một đời sống?','Tử tâm','Tâm tái tục','Tâm hướng ngũ môn','Cuti là chức năng kết thúc đời sống hiện tại. Paṭisandhi là tái tục.'],
    ['duyen-he','Một tình huống có thể liên quan đến bao nhiêu loại duyên hệ?','Có thể có nhiều loại','Luôn đúng một loại','Luôn đủ 24 loại','Mỗi duyên mô tả một cách trợ giúp. Phạm vi áp dụng tùy các pháp liên hệ.'],
    ['niet-ban','Tâm đạo lấy Niết-bàn làm cảnh. Tâm đạo thuộc nhóm nào?','Hữu vi','Vô vi','Chế định','Tâm đạo sinh do điều kiện, dù đối tượng của tâm đạo là vô vi.'],
    ['thien','Quán sát tính sinh diệt của kinh nghiệm gần với trọng tâm nào?','Vipassanā','Học thuộc mẫu đề','Phân loại văn bản','Thiền quán hướng đến tuệ thấy các đặc tướng của pháp hữu vi.'],
    ['triet-hoc','Một mô hình AI phân loại được âm thanh. Có thể kết luận gì từ riêng kết quả này?','Mô hình thực hiện được nhiệm vụ phân loại','Mô hình có cảm thọ','Mô hình có nhĩ thức','Tương đồng về chức năng chưa đủ để xác lập kinh nghiệm chủ quan.']
  ];
  const stories = [
    {title:'Lá kinh thất lạc',role:'Người giữ thư viện',goal:'Giúp An tìm đúng văn bản cho buổi đọc tối nay.',item:'Phiếu tra cứu',nodes:[
      ['An đưa bạn một mảnh giấy ghi “SN 22.59”. Mưa bắt đầu rơi ngoài hiên. Bạn chỉ kịp mang một cuốn mục lục vào kho.','tang-kinh',
        ['Mang mục lục Tương Ưng Bộ','Bạn nhận ra SN là Saṃyutta Nikāya. Phiếu tra cứu đưa hai bạn đến đúng kệ.',1],
        ['Mang mục lục Trung Bộ','Bạn gặp toàn mã MN. An quay ra lấy mục lục SN giúp bạn.',0]],
      ['Trong ngăn kéo có hai thẻ cùng ghi “năm uẩn”. An muốn biết bản nào có thể dẫn làm kinh văn.','tam-tang',
        ['Chọn đoạn bình giải trong Thanh Tịnh Đạo','An phát hiện đây là lời luận giải. Hai bạn phải tra lại nguồn kinh.',0],
        ['Đối chiếu thẻ SN 22.59 với mục lục kinh','Bạn xác nhận được mã kinh và để riêng lời bình giải cho phần đọc thêm.',1]],
      ['An đọc thử tấm thẻ vừa chép. “Vậy vô ngã nghĩa là chẳng ai phải chịu trách nhiệm về việc mình làm?”','duyen-khoi',
        ['Giải thích vì sao năm uẩn không phải tự ngã thường hằng','An sửa thẻ, phân biệt vô ngã với việc phủ nhận trách nhiệm quy ước.',1],
        ['Giữ nguyên câu ấy vì nghe ngắn gọn','Người hướng dẫn chỉ ra bước suy luận còn thiếu. Hai bạn thu hồi thẻ để sửa.',0]]
    ],branch:['Dùng phiếu vừa tìm để đánh dấu bản kinh','Nhờ An dẫn đường trở lại kệ SN'],end:['An và bạn kịp mở buổi đọc với bản kinh, lời giải thích và nguồn dẫn rõ ràng.','Buổi đọc chuyển thành buổi cùng tra cứu. An giữ lại những thẻ cần sửa để hai bạn kiểm tra lần nữa.']},
    {title:'Tiếng chuông sau mưa',role:'Người hướng dẫn nhóm học',goal:'Cùng Mai dựng lại trải nghiệm nghe chuông bằng ba thẻ quan sát.',item:'Thẻ quan sát',nodes:[
      ['Chuông vừa ngân. Mai viết “tai” vào ô cảnh và “tiếng chuông” vào ô cửa. Bạn sẽ làm gì?','canh-cua',
        ['Giữ nguyên vì âm thanh đi vào tai','Mai thử đọc lại và thấy hai ô bị đảo. Âm thanh là cảnh, nhĩ môn là cửa.',0],
        ['Đổi hai thẻ cho nhau','Mai ghi lại chính xác điều được nghe và cửa qua đó âm thanh được biết.',1]],
      ['Mai nói “Tớ nghe và thấy dễ chịu. Có phải hai việc ấy giống nhau?”','ngu-uan',
        ['Đặt thẻ nhĩ thức cạnh thẻ thọ','Mai nhận ra hai chức năng có thể đi cùng nhau. Nhĩ thức biết âm thanh, thọ cảm nhận sắc thái dễ chịu.',1],
        ['Gộp cả hai vào thọ uẩn','Mai hỏi lại chức năng nào biết cảnh. Nhóm tách chức năng biết cảnh của thức khỏi cảm thọ.',0]],
      ['Trời đã tối. Chuông im hẳn, Mai vẫn nhớ được tiếng ngân lúc chiều. Bạn đặt thẻ cuối vào đâu?','y-mon',
        ['Nhĩ môn, vì ký ức có âm thanh','Mai nhận ra lúc này không còn âm thanh bên ngoài. Nhóm chuyển thẻ ký ức sang ý môn.',0],
        ['Ý môn, vì Mai đang nhớ lại','Mai ghép được cảnh hiện tại với ký ức của buổi chiều mà vẫn phân biệt hai lộ tâm.',1]]
    ],branch:['Dùng thẻ cảnh đã ghi để giải thích cho Mai','Quay lại sân chuông và sửa thẻ cảnh cùng Mai'],end:['Mai tự kể lại được điều đã nghe, cảm thọ đi cùng và ký ức về tiếng chuông. Nhóm mời bạn hướng dẫn buổi học sau.','Mai đề nghị diễn lại cảnh nghe chuông. Cả nhóm dùng những thẻ còn nhầm để chuẩn bị buổi ôn.']}
  ];
  // Chọn sai cảnh mở đầu sẽ đưa người chơi sang một nhiệm vụ tìm lại manh mối.
  const recovery=[
    ['Ở kệ SN, An phát hiện hai bìa sách đều có số 22. Bạn tìm dấu hiệu gì để xác nhận đúng bộ?','tang-kinh',
      ['Dòng chữ Saṃyutta Nikāya','An mở đúng Tương Ưng Bộ và trao bạn bản kinh để soạn thẻ về vô ngã.',1],
      ['Dòng chữ Aṅguttara Nikāya','Đây là Tăng Chi Bộ. An nhờ thủ thư tìm bản kinh SN trước khi hai bạn soạn thẻ.',0]],
    ['Mai dẫn bạn ra hiên. Mưa đã tạnh nhưng nước vẫn nhỏ từ mái ngói. Hãy chọn thẻ cảnh của nhĩ thức để sửa bảng.','canh-cua',
      ['Giọt nước lấp lánh','Ánh sáng là cảnh của mắt. Mai đổi thẻ sang âm thanh rồi cả nhóm vào phòng.',0],
      ['Tiếng tí tách','Mai đặt thẻ âm thanh vào ô cảnh và cùng bạn trở vào phòng.',1]]
  ];
  const node=g=>g.i===1&&!g.hasItem?recovery[g.id]:stories[g.id].nodes[g.i];
  const pairs = [['Citta','Tâm','tam'],['Cetasika','Tâm sở','tam-so'],['Rūpa','Sắc','sac'],['Nibbāna','Niết-bàn','niet-ban'],['Vedanā','Thọ','ngu-uan'],['Cetanā','Tư','cetana'],['Paññatti','Chế định','bon-phap'],['Vipāka','Quả','nghiep'],['Samatha','Thiền chỉ','thien'],['Vipassanā','Thiền quán','thien'],['Kamma','Nghiệp','nghiep'],['Bhavaṅga','Hữu phần','y-mon']];
  const shuffle = items => {
    const a=items.slice();
    for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
    return a;
  };
  const library = () => [...pairs,...ptLessons.map(l=>[l.pali,l.vi,'@'+l.id])];
  const link = id => {
    const l=dhammaLessons.find(x=>x.id===id);
    const p=ptLessons.find(x=>'@'+x.id===id);
    return '<a class="text-button" href="'+esc(l?dhammaHref(l.track,id):ptHref(p.id))+'">Đọc lại · '+esc(l?l.title:p.vi)+'</a>';
  };
  const topics = {all:'Tổng hợp',base:'Tam tạng',mind:'Vi diệu pháp',pt:'24 duyên'};
  function deck(topic){
    const qs=bank.filter((q,i)=>topic==='all'||(topic==='base'?i<5:topic==='mind'&&i>=5));
    if(topic==='pt'||topic==='all') for(const p of ptLessons){
      const wrong=shuffle(ptLessons.filter(x=>x.id!==p.id)).slice(0,2);
      qs.push(['@'+p.id,'Tên Việt nào tương ứng với '+p.pali+' trong bộ bài 24 duyên?',p.vi,...wrong.map(x=>x.vi),p.explain]);
    }
    return shuffle(qs).slice(0,5);
  }
  const key='pochacco-library:hoc-phat:play:v1';
  let game,records={},saved=true;
  try{const raw=JSON.parse(localStorage.getItem(key)||'{}');if(raw&&typeof raw==='object'&&!Array.isArray(raw))records=raw;}catch{saved=false;}
  const btn=(label,action,value='',cl='')=>'<button type="button" class="hp-button '+cl+'" data-action="hp-'+action+'" data-value="'+esc(value)+'">'+esc(label)+'</button>';
  const best=id=>Number.isInteger(records[id])?records[id]:0;
  function record(id,n){
    records[id]=Math.max(best(id),n);
    try{localStorage.setItem(key,JSON.stringify(records));saved=true;}catch{saved=false;}
  }
  const scene=kind=>'<div aria-hidden="true" class="hp-scene hp-'+kind+'"><i></i><b></b><span></span></div>';
  const menu=()=>'<header class="page-head"><h1>Vừa học vừa chơi</h1><p>Thử sức với một lượt ngắn hoặc bước vào một câu chuyện.</p></header>'+sutraJourney.promo()+
    '<div class="hp-grid"><section class="card">'+scene('sun')+'<h2>Năm câu qua cửa</h2><p>Chọn chủ đề và thử trả lời đúng 5 câu. Cuối lượt có thể chơi lại các câu đã nhầm.</p><div class="hp-actions">'+
    Object.entries(topics).map(([id,label])=>btn(label+(best(id)?' · '+best(id)+'/5':''),'quiz',id)).join('')+'</div></section>'+
    '<section class="card">'+scene('leaf')+'<h2>Đôi thẻ Pāli</h2><p>Chọn một từ Pāli rồi chạm vào nghĩa tiếng Việt. Ghép đủ 5 đôi với ít lần thử nhất.</p>'+btn('Chia thẻ','pairs','','primary')+(best('pairs')?'<p class="meta">Kỷ lục ghép đúng ngay lần đầu · '+best('pairs')+'/5</p>':'')+'</section></div>'+
    '<h2 class="hp-heading">Nhập vai</h2><div class="hp-grid">'+stories.map((s,i)=>'<section class="card">'+scene(i?'bell':'night')+'<p class="kicker">'+esc(s.role)+'</p><h3>'+esc(s.title)+'</h3><p>'+esc(s.goal)+'</p>'+btn('Vào truyện','story',i,'primary')+(best('story'+i)?'<p class="meta">Kỷ lục · '+best('story'+i)+'/3</p>':'')+'</section>').join('')+'</div><p class="meta">Hai truyện hư cấu dùng để luyện kiến thức. Kỷ lục lưu trên trình duyệt này.</p>';
  function startQuiz(qs,topic){
    game={kind:'quiz',topic,qs,i:0,score:0,miss:[],options:shuffle([0,1,2])};
  }
  function view(){
    const g=game;
    if(!g)return menu();
    const story=g.kind==='story'?stories[g.id]:null;
    const total=story?3:g.kind==='pairs'?5:g.qs.length;
    const title=story?story.title:g.kind==='pairs'?'Đôi thẻ Pāli':'Năm câu qua cửa';
    const head='<div class="hp-top">'+btn('← Sảnh chơi','exit')+'<strong>'+esc(title)+'</strong></div>';
    if(g.finished)return head+'<section class="card hp-stage">'+scene(story?(g.id?'bell':'night'):'sun')+'<h2>'+(story?(g.score===3?'Trọn vẹn hành trình':'Một buổi học đáng nhớ'):g.kind==='pairs'?'Đã ghép đủ 5 đôi':'Đúng '+g.score+'/'+total+' câu')+'</h2><p>'+
      esc(story?story.end[g.score===3?0:1]+' Bạn thu được '+g.score+'/3 dấu xác nhận.':g.kind==='pairs'?g.tries+' lần thử · '+g.score+' đôi đúng ngay lần đầu.':g.miss.length?'Ôn lại các bài bên dưới hoặc thử lại những câu vừa nhầm.':'Bạn đã trả lời đúng cả lượt.')+'</p>'+
      '<div class="hp-links">'+[...new Set(g.miss)].map(link).join('')+'</div><div class="hp-actions">'+(g.kind==='quiz'&&g.miss.length?btn('Ôn câu sai','retry'):'')+btn('Chơi lại','again','','primary')+'</div></section>';
    if(g.kind==='pairs'){
      const cards=(ids,col)=>ids.map(i=>'<button type="button" class="hp-button '+(g.done.includes(i)?'ok':!col&&g.pick===i?'chosen':'')+'" data-action="hp-'+(col?'right':'left')+'" data-value="'+i+'" '+(g.done.includes(i)||col&&g.pick==null?'disabled':'')+(!col?' aria-pressed="'+(g.pick===i)+'"':'')+'>'+(g.done.includes(i)?'✓ ':'')+esc(g.rows[i][col])+'</button>').join('');
      return head+'<section class="card hp-stage"><h2>'+g.done.length+'/5 đôi · '+g.tries+' lần thử</h2><p>Chọn từ bên trái, rồi chọn nghĩa bên phải.</p><div class="hp-pairs"><div><strong>Pāli</strong>'+cards([0,1,2,3,4],0)+'</div><div><strong>Tiếng Việt</strong>'+cards(g.order,1)+'</div></div><p role="status">'+esc(g.note||'')+'</p>'+(g.last!=null?link(g.rows[g.last][2]):'')+(g.done.length===5?btn('Xem kết quả','next','','primary'):'')+'</section>';
    }
    const q=story?node(g):g.qs[g.i],answered=g.answer!=null;
    const opts=story?q.slice(2).map(x=>x[0]):g.options.map(i=>q[i+2]);
    const ok=answered&&(story?q[g.answer+2][2]:g.options[g.answer]===0);
    const extra=story&&g.i===1?'<p class="hp-clue">'+esc(g.hasItem?'Trong túi có '+story.item.toLowerCase()+'. '+story.branch[0]+'.':story.branch[1]+'.')+'</p>':'';
    return head+'<article class="card hp-stage">'+(story?scene(g.id?'bell':'night'):'')+'<p class="kicker">'+(story?'Cảnh ':'Câu ')+(g.i+1)+' / '+total+' · '+(story?'Dấu xác nhận':'Đúng')+' '+g.score+'</p>'+extra+
      '<h2>'+esc(story?q[0]:q[1])+'</h2>'+(!answered?'<div class="hp-options">'+opts.map((o,i)=>btn(o,'answer',i)).join('')+'</div>':
      '<div class="hp-feedback '+(ok?'ok':'')+'" role="status"><strong>'+(story?'Bạn chọn':ok?'Chính xác':'Chưa đúng')+' · '+esc(opts[g.answer])+'</strong><p>'+esc(story?q[g.answer+2][1]:q[5])+'</p>'+(!story&&!ok?'<p><strong>Đáp án đúng</strong> · '+esc(q[2])+'</p>':'')+link(story?q[1]:q[0])+'</div>'+btn(g.i+1===total?'Xem kết quả':story?'Đi tiếp':'Câu tiếp theo','next','','primary'))+'</article>';
  }
  function act(action,value){
    const g=game,i=Number(value);
    if(action==='exit')game=null;
    else if(action==='quiz'&&Object.hasOwn(topics,value))startQuiz(deck(value),value);
    else if(action==='story'&&stories[i])game={kind:'story',id:i,i:0,score:0,miss:[]};
    else if(action==='pairs')game={kind:'pairs',rows:shuffle(library()).slice(0,5),order:shuffle([0,1,2,3,4]),tries:0,done:[],miss:[],score:0};
    else if(!g)return;
    else if(action==='again'&&g.finished)return act(g.kind,g.kind==='quiz'?g.topic:g.id);
    else if(action==='retry'&&g.finished&&g.kind==='quiz'&&g.miss.length)startQuiz(g.qs.filter(q=>g.miss.includes(q[0])),g.topic);
    else if(g.finished)return;
    else if(g.kind==='pairs'){
      if(action==='next'&&g.done.length===5){g.finished=true;record('pairs',g.score);}
      else if(!g.rows[i]||g.done.includes(i))return;
      else if(action==='left'){g.pick=i;g.note='Đã chọn '+g.rows[i][0];g.last=null;}
      else if(action==='right'&&g.pick!=null){
        g.tries++;
        const row=g.rows[g.pick];
        if(i===g.pick){g.done.push(i);if(!g.miss.includes(row[2]+'|'+row[0]))g.score++;g.note='Đúng rồi! '+row[0]+' — '+row[1];g.last=i;g.pick=null;}
        else {g.miss.push(row[2]+'|'+row[0]);g.note='Chưa khớp. Thử một nghĩa khác cho '+row[0]+'.';}
        if(g.done.length===5)g.miss=g.miss.map(x=>x.split('|')[0]);
      }
    } else if(action==='answer'&&g.answer==null&&Number.isInteger(i)&&i>=0&&i<(g.kind==='story'?2:3)){
      const s=g.kind==='story'?stories[g.id]:null;
      const ok=s?node(g)[i+2][2]:g.options[i]===0;
      g.answer=i;
      if(ok)g.score++;else g.miss.push(s?node(g)[1]:g.qs[g.i][0]);
      if(s&&g.i===0)g.hasItem=!!ok;
    } else if(action==='next'&&g.answer!=null){
      g.answer=null;g.i++;g.options=shuffle([0,1,2]);
      if(g.i===(g.kind==='story'?3:g.qs.length)){
        g.finished=true;
        if(g.kind==='story')record('story'+g.id,g.score);
        else if(g.qs.length===5)record(g.topic,g.score);
      }
    }
  }
  function page(){return '<div class="hp-play">'+view()+(!saved?'<p role="status">Kỷ lục chỉ lưu trong lượt xem này.</p>':'')+'</div>';}
  function click(action,value){
    act(action,value);
    pageContent.innerHTML=page();
    if(action==='left'||action==='right'){
      const side=game.pick==null?'left':'right';
      pageContent.querySelector('[data-action="hp-'+side+'"]:enabled, [data-action="hp-next"]')?.focus({preventScroll:true});
      return;
    }
    const target=pageContent.querySelector('.hp-feedback')||pageContent.querySelector('.hp-stage h2, .page-head h1');
    if(target){target.tabIndex=-1;target.focus({preventScroll:true});target.scrollIntoView({block:'center'});}
  }
  return {page,click};
})();
