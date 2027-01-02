// Mỗi bài lưu ba kết quả độc lập trên trình duyệt.
const paliCourse = (() => {
  const lessons = paliLessons, baseCount = 28, total = lessons.length, key = 'pochacco.pali.v1';
  let saved = {}, persistent = true, round;
  try {
    const data = JSON.parse(localStorage.getItem(key));
    if (data && typeof data === 'object' && !Array.isArray(data)) saved = data;
  } catch { persistent = false; }
  function save() {
    try { localStorage.setItem(key,JSON.stringify(saved)); }
    catch { persistent = false; }
  }
  function shuffle(items) {
    const a = [...items];
    for(let i=a.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [a[i],a[j]]=[a[j],a[i]];
    }
    if(a.length>1 && a.every((x,i)=>x===items[i])) a.push(a.shift());
    return a;
  }
  const href = n => '#/pali?bai='+n;
  const score = n => Number(saved[n]) & 7;
  const count = n => [1,2,4].filter(bit=>score(n)&bit).length;
  const range = n => lessons[n-1].start+'–'+((lessons[n]?.start||382)-1);
  // Chỉ dùng các liên kết nguồn công khai. Tệp Drive và kho chữ riêng được quản lý trong biểu ghi sách.
  const sources = {
    ht: {name:'Pāli hàm thụ', by:'Tỳ khưu Giác Giới · tái bản 2013', count:526, offset:0, url:'https://www.vdpzoom.com/pali/pdf/Pali%20H%C3%A0m%20Th%E1%BB%A5%20%28TK%20Gi%C3%A1c%20Gi%E1%BB%9Bi%29.pdf', role:'Tra ngữ pháp theo chủ đề, ngữ cách, cấu trúc câu và dịch.'},
    cb: {name:'Pāli căn bản', by:'B. Ānanda Maitreya · Thích nữ Tịnh Vân dịch', count:346, offset:1, url:'https://vicasa.org/wp-content/uploads/2024/07/Pali-Made-easy-PALI-CAN-BAN-Tinh-Van.pdf', role:'Từng bước học ngữ pháp và rèn dịch; bản điện tử dàn trang lại.'}
  };
  const sourceLink = (id,printed,label) => {
    const b=sources[id];return '<a href="'+b.url+'#page='+(printed+b.offset)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+'</a>';
  };
  function sourceCatalog(){
    return '<section class="pi-box pi-sources"><h2>Giáo trình và nguồn số hóa</h2><p>28 bài chính theo Cổ ngữ Pāli (Đại cương). Hai tài liệu dưới đây bổ trợ cách giải thích và giúp mở rộng chương trình.</p>'+
      '<div class="pi-source-grid">'+Object.entries(sources).map(([id,b])=>'<article class="pi-source"><h3>'+esc(b.name)+'</h3><p class="pi-hint">'+esc(b.by)+'</p><p>'+esc(b.role)+'</p><p><strong>'+b.count+' trang PDF</strong> · đã trích lớp chữ</p>'+sourceLink(id, id==='ht'?1:0,'Mở PDF nguồn')+'</article>').join('')+'</div>'+
      '<p class="pi-hint">Kho chữ riêng đã lưu theo trang. Bản điện tử chưa soát từng trang với sách giấy, nên dùng số trang PDF khi đối chiếu. Đặc biệt, số trang in trong bản điện tử Căn bản không được mặc định là số trang của sách giấy.</p>'+
      '<h3>Học bổ trợ</h3><p>'+link(href(29),'Mẫu tự trước khi bắt đầu Bài 1')+' · '+link(href(30),'Phủ định và câu hỏi')+' · '+link(href(31),'Tiếp đầu ngữ')+' · '+link(href(32),'Từ ghép')+'</p></section>';
  }
  function sourceRefs(n,l){
    if(!l.sourceRefs?.length)return '';
    return '<section class="pi-box pi-sources"><h2>'+ (n<=baseCount?'Đọc thêm theo giáo trình':'Nguồn đối chiếu bài bổ trợ')+'</h2>'+
      '<p class="pi-hint">'+(n<=baseCount?'Trang đọc gợi ý theo chủ đề. Bài hiện có vẫn theo slide Cổ ngữ Pāli.':'Lời giảng, câu ví dụ và bài tập được biên soạn mới từ kiến thức ngữ pháp trong các tài liệu.')+'</p>'+
      '<ul>'+l.sourceRefs.map(r=>'<li>'+sourceLink(r.source,r.from,sources[r.source].name+' · tr. '+r.from+(r.to===r.from?'':'–'+r.to))+'<span class="pi-hint"> · '+esc(r.topic)+' (trang PDF '+(r.from+sources[r.source].offset)+')</span></li>').join('')+'</ul>'+
      '<p class="pi-hint">Số trang in ghi theo bản điện tử đang liên kết. Kiểm tra lại ảnh trang gốc khi trích dẫn.</p></section>';
  }

  const valid = id => /^[a-zA-Z0-9_-]{20,90}$/.test(id||'');
  const link = (url,label,cls='') => '<a class="'+cls+'" href="'+url+'">'+esc(label)+'</a>';
  const button = (cmd,label,cls='',extra='') => '<button type="button" data-pi="'+cmd+'" class="'+cls+'" '+extra+'>'+esc(label)+'</button>';
  function pdf(n){
    if(n>baseCount)return sourceRefs(n,lessons[n-1]);
    const attached=valid(saved.pdf);
    return '<div class="pi-bar">'+(attached?'<a target="_blank" rel="noreferrer" href="https://drive.google.com/file/d/'+saved.pdf+'/view#page='+(n?lessons[n-1].start:1)+'">Mở PDF trên Drive ↗</a>'+button('detach','Bỏ liên kết trên máy này'):button('attach','Gắn PDF từ Drive'))+'</div>'+
      '<p class="pi-hint">Cổ ngữ Pāli (Đại cương) · NS. TS. Thích Tịnh Vân · '+(n?'trang '+range(n):'394 trang, phụ lục từ trang 382')+'</p>'+(n?sourceRefs(n,lessons[n-1]):'');
  }
  const read = n => saved['read'+n]===true;
  const practiceHref = n => href(n)+'&muc=luyen';
  function caseLesson(cases){
    function marked(c){
      const [first,last]=c.pi.split(c.focus);
      return esc(first)+'<strong>'+esc(c.focus)+'</strong>'+esc(last);
    }
    function table(title,headers,fields){
      return '<table class="pi-case-table"><caption>'+title+'</caption><thead><tr><th scope="col">Cách</th>'+
        headers.map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+
        cases.map((c,i)=>'<tr><th scope="row">'+button('case-'+i,(i+1)+'. '+c.name,'pi-case-link','aria-controls="pi-case-'+i+'"')+'</th>'+
          fields(c).map(cell=>'<td>'+cell+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
    }
    const endings=(c,prefix)=>[c.sg,c.pl].map(forms=>forms.split(', ').map(f=>'<span lang="pi">'+prefix+esc(f)+'</span>').join(', '));
    return '<p>Đọc theo hàng ngang để so sánh số ít với số nhiều. Chọn tên cách ở bất kỳ bảng nào để xem bài giảng.</p>'+
      table('Đuôi biến cách của danh từ nam tính tận cùng bằng a',['Số ít','Số nhiều'],c=>endings(c,'-'))+
      '<p>Với <b lang="pi">nara</b> (người đàn ông), bỏ <b>a</b> cuối rồi ghép <b>nar-</b> với đuôi trong bảng. Chẳng hạn, ở cách 3 số ít, <b>nar-</b> ghép với <b>-ena</b> thành <b lang="pi">narena</b>. Các dạng ngăn bằng dấu phẩy là những cách viết có thể gặp ở cùng một ô.</p>'+
      table('Biến cách của nara',['Số ít','Số nhiều'],c=>endings(c,'nar'))+
      table('Nhận diện tám cách trong câu',['Câu hỏi','Ví dụ Pāli'],c=>[esc(c.ask),'<span lang="pi">'+marked(c)+'</span>'])+
      '<h2>Giảng từng cách</h2>'+cases.map((c,i)=>
        '<details class="pi-case-note" id="pi-case-'+i+'"'+(i===0?' open':'')+'><summary>'+(i+1)+'. '+esc(c.name)+' · <span lang="pi">'+esc(c.pali)+'</span></summary>'+
        '<p><b>'+esc(c.ask)+'</b> · '+sourceLink('ht',[441,443,447,451,456,460,463,466][i],'Hàm thụ, tr. '+[441,443,447,451,456,460,463,466][i])+'</p><div class="pi-example"><p lang="pi">'+marked(c)+'</p><p>'+esc(c.vi)+'</p></div><p>'+esc(c.explain)+'</p>'+
        '<h3>So sánh</h3><p lang="pi"><b>'+esc(c.other)+'</b></p><p>'+esc(c.compare)+'</p>'+
        (c.extension?'<h3>Mở rộng cách dùng</h3><p>'+esc(c.extension.rule)+'</p><div class="pi-example"><p lang="pi">'+esc(c.extension.pi)+'</p><p>'+esc(c.extension.vi)+'</p></div><p>'+esc(c.extension.explain)+'</p>':'')+
        '<h3>Thử xác định cách</h3><p>'+esc(c.q)+'</p><details><summary>Xem lời giải</summary><p>'+esc(c.a)+'</p></details>'+
        button('caseback-'+i,'↑ Về dòng '+(i+1)+' trong bảng nara','pi-return')+'</details>').join('');
  }
  function detailLesson(t){
    if(!t.topics)return '';
    const cases=lessons[0].theory.cases;
    const refs=(t.refs||[]).map(r=>'<details class="pi-case-note"><summary>Tra 8 cách · '+esc(r.title)+'</summary>'+
      '<p>Chọn tên cách để xem câu hỏi gợi ý. Các dạng cùng ô được ngăn bằng dấu phẩy.</p>'+
      '<table class="pi-case-table"><caption>'+esc(r.title)+'</caption><thead><tr><th scope="col">Cách</th><th scope="col">Số ít</th><th scope="col">Số nhiều</th></tr></thead><tbody>'+
      r.forms.map((pair,i)=>'<tr><th scope="row"><details><summary>'+(i+1)+'. '+esc(cases[i].name)+'</summary>'+esc(cases[i].ask)+'</details></th>'+
        pair.map(v=>'<td lang="pi">'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></details>').join('');
    return refs+'<h2>Đọc từng ví dụ</h2><p>Chọn một mục, tự dịch câu Pāli rồi mở bản dịch để đối chiếu.</p>'+
      '<table class="pi-topics"><thead><tr><th scope="col">Mục</th><th scope="col">Ví dụ Pāli</th></tr></thead><tbody>'+
      t.topics.map((v,i)=>'<tr><th scope="row">'+button('topic-'+i,(i+1)+'. '+v.title,'pi-case-link','id="pi-row-'+i+'" aria-controls="pi-topic-'+i+'"')+'</th><td lang="pi">'+esc(v.pi)+'</td></tr>').join('')+'</tbody></table>'+
      t.topics.map((v,i)=>'<details class="pi-case-note" id="pi-topic-'+i+'"'+(i===0?' open':'')+'><summary>'+(i+1)+'. '+esc(v.title)+'</summary>'+
        '<div class="pi-example"><p lang="pi">'+esc(v.pi)+'</p><details><summary>Đối chiếu bản dịch</summary><p>'+esc(v.vi)+'</p></details></div>'+
        '<h3>Cách phân tích</h3><p>'+esc(v.explain)+'</p><h3>Thử sức</h3><p>'+esc(v.q)+'</p>'+
        '<details><summary>Xem lời giải</summary><p>'+esc(v.a)+'</p></details>'+button('topicback-'+i,'↑ Về mục '+(i+1)+' trong bảng ví dụ','pi-return')+'</details>').join('');
  }
  function theory(n,l){
    const t=l.theory, g=t.guide;
    const walkthrough='<h2>'+esc(g.title)+'</h2><p>'+esc(g.intro)+'</p>'+
      '<div class="pi-example"><p lang="pi">'+esc(g.pi)+'</p><details><summary>Đối chiếu bản dịch</summary><p>'+esc(g.vi)+'</p></details></div>'+
      '<ol class="pi-steps">'+g.steps.map(step=>'<li>'+esc(step)+'</li>').join('')+'</ol>'+
      '<aside class="pi-pitfall"><h3>Điểm dễ nhầm</h3><p>'+esc(g.pitfall)+'</p></aside>';
    const task=(q,a)=>'<p>'+esc(q)+'</p><details><summary>Xem lời giải</summary><p>'+esc(a)+'</p></details>';
    const rows=(t.rows||[]).map((row,i)=>'<tr>'+row.map((cell,j)=>{
      const tag=i&&j?'td':'th';
      return '<'+tag+(i?(j?'':' scope="row"'):' scope="col"')+'>'+esc(cell)+'</'+tag+'>';
    }).join('')+'</tr>');
    return '<article class="pi-box pi-theory"><p class="pi-hint">'+(n<=baseCount?'Đọc kèm Cổ ngữ Pāli · tr. '+esc(g.pages):'Bài bổ trợ · nguồn đối chiếu ở cuối bài')+'</p><h2>'+esc(t.title)+'</h2><p>'+esc(t.rule)+'</p>'+
      (t.cases?caseLesson(t.cases):'<table aria-label="Bảng mẫu bài '+n+'"><thead>'+rows[0]+'</thead><tbody>'+rows.slice(1).join('')+'</tbody></table>')+
      detailLesson(t)+'<h2>Phân tích câu mẫu</h2><div class="pi-example"><p lang="pi">'+esc(l.pi)+'</p><p>'+esc(l.vi)+'</p></div>'+
      '<p>'+esc(t.analysis)+'</p>'+walkthrough+'<h2>Tự kiểm tra</h2>'+
      '<h3>1. Hiểu quy tắc</h3>'+task(t.question,t.answer)+'<h3>2. Vận dụng</h3>'+task(g.q,g.a)+
      '<div class="pi-bar">'+button('read',read(n)?'✓ Đã đọc lý thuyết':'Đánh dấu đã đọc',read(n)?'pi-ok':'','aria-pressed="'+read(n)+'"')+
      link(practiceHref(n),'Sang luyện tập →','pi-primary')+'</div></article>';
  }
  function catalogue(){
    const done=lessons.filter((_,i)=>score(i+1)===7).length;
    const next=lessons.findIndex((_,i)=>score(i+1)!==7)+1;
    const resume=lessons[saved.last-1] && score(saved.last)!==7?Number(saved.last):next||1;
    return '<h1>Cổ ngữ Pāli</h1><div class="pi-box"><h2>'+done+' / '+total+' bài đã luyện xong</h2><progress max="'+total+'" value="'+done+'"></progress>'+
      '<p>Đã đọc lý thuyết '+lessons.filter((_,i)=>read(i+1)).length+'/'+total+' bài. Hoàn thành ba hoạt động để ghi nhận kết quả luyện tập.</p><div class="pi-bar">'+
      link(href(resume),(done===total?'Ôn lại':saved.last?'Học tiếp':'Bắt đầu')+' bài '+resume,'pi-primary')+link('#/doc?bai=pali','Thuật ngữ Bộ Vị Trí')+'</div>'+
      pdf(0)+'</div>'+sourceCatalog()+'<label for="pi-find">Tìm theo số bài, từ Pāli hoặc nghĩa tiếng Việt</label><input type="search" id="pi-find" placeholder="Ví dụ: cakkhu, con mắt, 15"><div id="pi-results">'+list('')+'</div>';
  }
  function list(query){
    const q=normalize(query.trim());
    return [[1,8,'Danh từ và động từ'],[9,15,'Các mẫu biến cách'],[16,23,'Đại từ, phân từ và từ bổ nghĩa'],[24,baseCount,'Cú pháp và thể của động từ'],[baseCount+1,total,'Bài học bổ trợ từ hai sách']].map(([a,b,title])=>{
      let rows='';
      for(let n=a;n<=b;n++){
        const l=lessons[n-1];
        if(q && (/^\d+$/.test(q)?Number(q)!==n:!normalize(JSON.stringify(l)).includes(q)))continue;
        rows+='<a href="'+href(n)+'"><strong>'+String(n).padStart(2,'0')+'</strong><span>'+esc(l.title)+'<small>'+(n<=baseCount?'Tr. '+range(n):'Bổ trợ')+' · '+(read(n)?'✓ Đã đọc':'Lý thuyết')+' · '+(score(n)===7?'✓ Hoàn thành':count(n)+'/3 hoạt động')+'</small></span></a>';
      }
      return rows?'<h2>'+title+'</h2><div class="pi-list">'+rows+'</div>':'';
    }).join('')||'<p>Không tìm thấy bài phù hợp.</p>';
  }
  function start(n,mode){
    const l=lessons[n-1], words=l.pi.split(' ');
    round={n,l,mode,words,order:shuffle(words.map((_,i)=>i)),picked:[],matched:[],left:null,tries:0,right:shuffle([0,1,2,3]),message:'',complete:false};
    // Randomize the correct answer across all positions.
    const pos=Math.floor(Math.random()*3);
    round.choices=Math.random()<0.5?[1,2]:[2,1];
    round.choices.splice(pos,0,0);
  }
  function exercise(){
    const {n,l,mode,words,order,picked,matched,left,choices,right,complete,message,tries}=round;
    const names=['Hỏi đáp','Ghép thẻ','Xếp câu'];
    let html='<div class="pi-bar">'+names.map((name,i)=>button('mode-'+i,(score(n)&(1<<i)?'✓ ':'')+name,'','aria-pressed="'+(i===mode)+'"')).join('')+'</div>';
    if(mode===0){
      html+='<h2>'+esc(l.q)+'</h2><div class="pi-bar">'+choices.map(i=>button('answer-'+i,l.answers[i],complete&&i===0?'pi-ok':round.wrong===i?'pi-no':'',complete?'disabled':'')).join('')+'</div>';
    }else if(mode===1){
      html+='<h2>Ghép nghĩa · '+matched.length+'/4</h2><p>Chọn một từ bên trái rồi chọn nghĩa bên phải.</p><div class="pi-columns">'+[[0,1,2,3],right].map((arr,col)=>'<div>'+arr.map(i=>button((col?'right-':'left-')+i,l.pairs[i][col],matched.includes(i)?'pi-ok':'',(matched.includes(i)?'disabled ':'')+(col?'':'lang="pi" aria-pressed="'+(i===left)+'"'))).join('')+'</div>').join('')+'</div>';
    }else{
      html+='<h2>Xếp theo đúng câu mẫu</h2><p>'+esc(l.vi)+'</p><div class="pi-line" lang="pi">'+(picked.map(i=>esc(words[i])).join(' ')||'…')+'</div><div class="pi-bar">'+order.map(i=>button('word-'+i,words[i],'','lang="pi" '+(picked.includes(i)?'disabled':''))).join('')+'</div>';
      if(!complete)html+='<div class="pi-bar">'+button('undo','Lùi một từ','',picked.length?'':'disabled')+button('check','Kiểm tra','pi-primary',picked.length===words.length?'':'disabled')+'</div>';
    }
    html+='<p role="status" class="pi-feedback">'+esc(message)+'</p>';
    if(complete)html+='<div class="pi-bar">'+button('reset','Chơi lại')+(score(n)!==7?button('mode-'+[0,1,2].find(i=>!(score(n)&(1<<i))),'Hoạt động tiếp theo','pi-primary'):link(n===total?'#/pali':href(n+1),n===total?'Xem tiến độ':'Sang bài '+(n+1),'pi-primary'))+'</div>';
    else if(tries)html+=button('reset','Làm lại');
    return html;
  }
  function page(){
    const params=new URLSearchParams(location.hash.split('?')[1]);
    const n=Number(params.get('bai')), id=params.get('pdf');
    if(valid(id)){
      saved.pdf=id;save();params.delete('pdf');
      history.replaceState(history.state,'','#/pali'+(params.size?'?'+params:''));
    }
    let html;
    if(!Number.isInteger(n)||!lessons[n-1])html=catalogue();
    else{
      saved.last=n;save();start(n,[0,1,2].find(i=>!(score(n)&(1<<i)))??0);
      const l=round.l, practice=params.get('muc')==='luyen';
      html='<div class="pi-bar">'+link('#/pali','← '+total+' bài')+(n>1?link(href(n-1),'Bài trước'):'')+(n<total?link(href(n+1),'Bài sau'):'')+'</div><h1>Bài '+n+' · '+esc(l.title)+'</h1>'+
      '<nav class="pi-bar pi-sections" aria-label="Phần bài học">'+link(href(n),'Lý thuyết'+(read(n)?' ✓':''),practice?'':'pi-primary')+
      link(practiceHref(n),'Luyện tập · '+count(n)+'/3',practice?'pi-primary':'')+'</nav>'+
      (practice?'<article class="pi-box"><p>'+esc(l.note)+'</p><div class="pi-example"><p lang="pi">'+esc(l.pi)+'</p><details><summary>Xem nghĩa tiếng Việt</summary>'+esc(l.vi)+'</details></div><details><summary>Ôn bốn từ và cụm từ</summary>'+l.pairs.map(([a,b])=>'<p><b lang="pi">'+esc(a)+'</b> — '+esc(b)+'</p>').join('')+'</details></article>'+
      '<section class="pi-box"><strong id="pi-score">'+count(n)+'/3 hoạt động</strong><div id="pi-exercise">'+exercise()+'</div></section>':theory(n,l))+pdf(n);
    }
    return '<section class="pi-course">'+html+'<p class="pi-hint">Ví dụ và bài tập biên soạn để học. '+(persistent?'Tiến độ và liên kết PDF lưu trên trình duyệt này.':'Trình duyệt đang chặn lưu. Tiến độ chỉ giữ trong lượt xem này.')+'</p></section>';
  }
  document.addEventListener('input',e=>{
    if(e.target.id==='pi-find')document.querySelector('#pi-results').innerHTML=list(e.target.value);
  });
  document.addEventListener('click',e=>{
    const btn=e.target.closest('[data-pi]');
    if(!btn||btn.disabled)return;
    const [cmd,v]=btn.dataset.pi.split('-'),i=Number(v);
    if(cmd==='topic'||cmd==='topicback'){
      const note=document.getElementById('pi-topic-'+i);
      if(!note)return;
      if(cmd==='topic')note.open=true;
      const target=cmd==='topic'?note.querySelector('summary'):document.getElementById('pi-row-'+i);
      target.focus({preventScroll:true});
      target.scrollIntoView({block:'start'});
      return;
    }
    if(cmd==='case'||cmd==='caseback'){
      const note=document.getElementById('pi-case-'+i);
      if(!note)return;
      if(cmd==='case')note.open=true;
      const target=cmd==='case'?note.querySelector('summary'):document.querySelectorAll('.pi-case-table')[1].querySelectorAll('.pi-case-link')[i];
      target.focus({preventScroll:true});
      target.scrollIntoView({block:'start'});
      return;
    }
    if(cmd==='read'){
      const n=round.n;
      saved['read'+n]=!read(n);save();
      btn.textContent=read(n)?'✓ Đã đọc lý thuyết':'Đánh dấu đã đọc';
      btn.classList.toggle('pi-ok',read(n));
      btn.setAttribute('aria-pressed',String(read(n)));
      document.querySelector('.pi-sections a').textContent='Lý thuyết'+(read(n)?' ✓':'');
      if(!persistent)notify('Chỉ lưu trong lượt xem này.');
      return;
    }
    if(cmd==='attach'||cmd==='detach'){
      if(cmd==='attach'){
        const url=prompt('Dán liên kết PDF dạng https://drive.google.com/file/d/…/view');
        if(!url)return;
        const id=url.trim().match(/^https:\/\/drive\.google\.com\/file\/d\/([\w-]+)(?:\/|$)/)?.[1];
        if(!valid(id))return notify('Liên kết Google Drive chưa đúng định dạng.');
        saved.pdf=id;
      }else delete saved.pdf;
      save();render();return;
    }
    const r=round;
    r.message='';
    const win=msg=>{r.complete=true;saved[r.n]=score(r.n)|(1<<r.mode);save();r.message=msg+(score(r.n)===7?' Đã hoàn thành bài '+r.n+'!':'');};
    if(cmd==='mode'||cmd==='reset')start(r.n,cmd==='mode'?i:r.mode);
    if(cmd==='answer'){
      if(i===0)win('Đúng! '+r.l.why);
      else {r.wrong=i;r.message='Chưa đúng. '+r.l.why;}
    }
    if(cmd==='left')r.left=i;
    if(cmd==='right'){
      if(r.left===null)r.message='Chọn từ Pāli trước nhé.';
      else if(r.left===i){
        r.tries++;r.matched.push(i);r.left=null;r.message='Đúng rồi!';
        if(r.matched.length===4)win('Ghép đủ bốn đôi sau '+r.tries+' lượt.');
      }else {r.tries++;r.message='Chưa khớp. Hãy thử nghĩa khác.';}
    }
    if(cmd==='word')r.picked.push(i);
    if(cmd==='undo')r.picked.pop();
    if(cmd==='check'){
      r.tries++;
      const j=r.picked.findIndex((x,k)=>r.words[x]!==r.words[k]);
      if(j<0)win('Đúng câu mẫu! '+r.l.vi);
      else {r.picked.length=j;r.message='Thử lại từ thứ '+(j+1)+'. Gợi ý: '+r.words[j]+'.';}
    }
    const host=document.querySelector('#pi-exercise');
    host.innerHTML=exercise();
    document.querySelector('.pi-sections a:last-child').textContent='Luyện tập · '+count(r.n)+'/3';
    document.querySelector('#pi-score').textContent=count(r.n)+'/3 hoạt động';
    (host.querySelector('[data-pi="'+btn.dataset.pi+'"]:not(:disabled)')||host.querySelector('[data-pi="reset"]')||host.querySelector('button')).focus({preventScroll:true});
  });
  return {page};
})();
