'use strict';

const reviewView = {query:'', queue:null, total:0, forgot:0, shown:false, quiz:null};
const reviewCards = () => reviewDeck(ptLessons.map(l=>({...l,other:ptOtherName(l)})),state.words,state.schedule);
const wordSource = item => (item.url?.startsWith('#/') ? '<a class="text-button" href="'+esc(item.url)+'">'+esc(item.source || 'Mở nguồn')+'</a>' :
  item.source ? '<span class="meta">'+esc(item.source)+'</span>' : '');

function reviewPage(mode) {
  if (mode !== 'on') reviewView.queue = null;
  if (mode !== '24-duyen') reviewView.quiz = null;
  if (mode === 'on') return reviewSession();
  if (mode === '24-duyen') return quizPage();
  const deck = reviewCards();
  const due = reviewDue(deck,state.schedule);
  const left = ptLessons.filter(l=>!state.schedule[conditionCardId(l.id)]);
  const next = deck.map(card=>state.schedule[card.id]?.due).filter(day=>day>reviewDay()).sort()[0];
  return studyHeader('Ôn tập',studyButton('Thêm thuật ngữ','word',null,'primary'))+
    '<section class="card review-today"><div><h2>'+(due.length?due.length+' thẻ cần ôn hôm nay':deck.length?'Hôm nay đã ôn xong':'Chưa có thẻ nào')+'</h2><p class="meta">'+
    (due.length?'Thẻ nhớ tốt sẽ cách xa dần: 1, 3, 7, 16, 35 rồi 90 ngày.':next?'Lần ôn kế tiếp: '+next.split('-').reverse().join('/')+'.':
      'Thêm thuật ngữ gặp khi đọc, hoặc đưa 24 duyên vào lịch ôn.')+'</p></div><div class="buttons">'+
    (due.length?'<a class="btn" href="#/on-tap?muc=on">Bắt đầu ôn</a>':'')+
    '<a class="btn secondary" href="#/on-tap?muc=24-duyen">Kiểm tra 24 duyên</a></div></section>'+
    (left.length?'<section class="card review-today"><div><h3>24 duyên</h3><p class="meta">'+(24-left.length)+'/24 duyên đang trong lịch ôn. Học xong bài nào, duyên ấy tự vào lịch ôn. Thêm cả thì mỗi ngày có 6 duyên mới.</p></div>'+
      btn('Thêm '+left.length+' duyên còn lại','review-add-all')+'</section>':'')+
    '<div class="section-head"><h2>Thuật ngữ của tôi</h2><span class="meta">'+state.words.length+' thuật ngữ</span></div>'+
    (state.words.length>6?'<div class="filters"><input type="search" id="word-search" aria-label="Tìm thuật ngữ" placeholder="Tìm thuật ngữ hoặc nghĩa…" value="'+esc(reviewView.query)+'"></div>':'')+
    '<div class="stack" id="word-list">'+wordList()+'</div>'+libraryBox('pali','Sách học Pāli trong thư viện');
}
function wordList() {
  const words = state.words.filter(w=>studyMatches(state.words.length>6?reviewView.query:'',w.term,w.meaning,w.english,w.note));
  if (!words.length) return studyEmpty(state.words.length?'Không có thuật ngữ phù hợp.':'Chưa có thuật ngữ. Khi đọc kinh, bôi đen một từ rồi bấm “Thêm từ”.');
  return words.map(w=>{
    const plan = state.schedule[w.id];
    return '<article class="source-item"><div class="head-split"><div><h3 lang="pi">'+esc(w.term)+'</h3><p>'+esc([w.meaning,w.english].filter(Boolean).join(' · '))+'</p></div>'+
      studyMenu(w.term,w.id,[['Chỉnh sửa','word'],['Xóa','delete-word']])+'</div>'+
      (w.note?'<p class="meta study-text">'+esc(w.note)+'</p>':'')+'<p class="meta">'+
      (plan&&plan.due>reviewDay()?'Ôn lại ngày '+plan.due.split('-').reverse().join('/'):'Cần ôn hôm nay')+'</p>'+wordSource(w)+'</article>';
  }).join('');
}
function wordForm(item = {}) {
  studyForm(item.id?'Chỉnh sửa thuật ngữ':'Thêm thuật ngữ','word',item,
    formField('Thuật ngữ (Pāḷi hoặc ngôn ngữ khác)','term',item.term,{required:true})+
    formField('Nghĩa tiếng Việt','meaning',item.meaning,{required:true,max:300})+
    formField('Tiếng Anh','english',item.english,{max:300})+
    formField('Ghi chú, câu chứa thuật ngữ','note',item.note,{textarea:true,max:1000})+
    formField('Nguồn','source',item.source,{max:240}),
    '<input type="hidden" name="link" value="'+esc(item.url)+'">');
}

// Bấm nút trên điện thoại có thể làm mất phần đang bôi đen, nên nhớ lại đoạn chọn gần nhất trong chánh văn.
let canonSelection = null;
document.addEventListener('selectionchange',()=>{
  const selection = window.getSelection();
  const body = document.querySelector('#canon-body');
  const text = selection?.toString().trim();
  if (!text || !body?.contains(selection.anchorNode)) return;
  const segment = (selection.anchorNode.parentElement || body).closest('.canon-segment');
  canonSelection = {body, text, line:segment?.querySelector('.canon-segment > div')?.textContent.trim() || '', lang:selection.anchorNode.parentElement?.lang};
});
function wordFromCanon() {
  const body = document.querySelector('#canon-body');
  const entry = document.querySelector('#canon-workspace')?.canonData?.entries.find(e=>e[entryAt.id]===route().query?.get('vb'));
  if (!body || !entry) return;
  const picked = canonSelection?.body === body && canonSelection.text.length <= 160 ? canonSelection : null;
  if (!picked) { notify('Bôi đen một từ hoặc cụm từ ngắn trong bài, rồi bấm “Thêm từ”.'); return; }
  const vietnamese = body.reading?.mode === 'vi';
  const english = picked.lang === 'en';
  const word = picked.text.replace(/\s+/g,' ').replace(/^[“”"'‘’.,;:!?()]+|[“”"'‘’.,;:!?()]+$/g,'');
  wordForm({term:vietnamese||english?'':word, meaning:vietnamese?word:'', english:english?word:'', note:picked.line.slice(0,1000),
    source:(entry[entryAt.code]+' · '+canonName(entry)).slice(0,240),
    url:canonHref(route().area,route().section,'',entry[entryAt.id])});
}

// ---------- Phiên ôn ----------

function reviewSession() {
  const deck = new Map(reviewCards().map(card=>[card.id,card]));
  if (!reviewView.queue) {
    reviewView.queue = reviewDue([...deck.values()],state.schedule).slice(0,40).map(card=>card.id);
    Object.assign(reviewView,{total:reviewView.queue.length,forgot:0,shown:false});
  }
  reviewView.queue = reviewView.queue.filter(id=>deck.has(id));
  const card = deck.get(reviewView.queue[0]);
  const back = '<a class="text-button" href="#/on-tap">← Ôn tập</a>';
  if (!card) return '<div class="page-head">'+back+'<h1>'+(reviewView.total?'Đã ôn xong':'Hôm nay không còn thẻ nào')+'</h1><p>'+
    (reviewView.total?reviewView.total+' thẻ, trong đó '+(reviewView.forgot?reviewView.forgot+' lần quên đã được hỏi lại.':'không quên thẻ nào.'):'Thêm thuật ngữ hoặc quay lại vào ngày mai.')+
    '</p></div><div class="buttons"><a class="btn" href="#/on-tap?muc=24-duyen">Kiểm tra 24 duyên</a><a class="btn secondary" href="#/">Về Hôm nay</a></div>';
  const left = new Set(reviewView.queue).size;
  return '<div class="page-head">'+back+'<h1>Ôn tập</h1><p class="meta" role="status">Còn '+left+' thẻ</p></div>'+
    '<section class="panel review-card"><p class="kicker">'+(card.word?'THUẬT NGỮ':'24 DUYÊN')+'</p><p class="review-front" lang="pi">'+esc(card.front)+'</p>'+
    (reviewView.shown
      ? '<div class="review-back"><p class="review-answer">'+esc(card.back)+'</p>'+(card.other?'<p class="meta">Bản in Bộ Vị Trí: '+esc(card.other)+'</p>':'')+(card.extra?'<p lang="en">'+esc(card.extra)+'</p>':'')+
        (card.note?'<p class="meta study-text">'+esc(card.note)+'</p>':'')+
        (card.lesson?'<a class="text-button" href="'+ptHref(card.lesson)+'">Đọc lại bài</a>':wordSource(card))+'</div>'+
        '<div class="buttons review-grades"><button type="button" class="btn secondary" data-action="review-again">Quên</button>'+
        '<button type="button" class="btn secondary" data-action="review-hard">Khó</button><button type="button" class="btn" data-action="review-good">Nhớ</button></div>'
      : '<div class="buttons review-grades"><button type="button" class="btn" data-action="review-show">Xem nghĩa</button></div>')+
    '</section><p class="meta review-keys">Phím tắt: Space xem nghĩa, 1 quên, 2 khó, 3 nhớ.</p>';
}
function quizPage() {
  reviewView.quiz ??= {items:makeConditionQuiz(ptLessons), at:0, right:0, picked:null, wrong:[]};
  const quiz = reviewView.quiz;
  const item = quiz.items[quiz.at];
  const back = '<a class="text-button" href="#/on-tap">← Ôn tập</a>';
  const lesson = id => ptLessons.find(l=>l.id===id);
  if (!item) return '<div class="page-head">'+back+'<h1>Đúng '+quiz.right+'/'+quiz.items.length+' câu</h1><p>'+
    (quiz.wrong.length?'Các duyên trả lời sai đã được đưa vào lịch ôn hôm nay.':'Bạn nhớ rất chắc.')+'</p></div>'+
    (quiz.wrong.length?'<div class="stack">'+quiz.wrong.map(lesson).map(l=>'<a class="source-item review-wrong" href="'+ptHref(l.id)+'"><strong>'+esc(l.vi)+'</strong> · <span lang="pi">'+esc(l.pali)+
      '</span><p class="meta">'+esc(l.explain)+'</p></a>').join('')+'</div>':'')+
    '<div class="buttons review-end"><button type="button" class="btn" data-action="review-quiz-new">Làm 10 câu khác</button>'+
    (quiz.wrong.length?'<a class="btn secondary" href="#/on-tap?muc=on">Ôn các thẻ hôm nay</a>':'')+'</div>';
  const done = quiz.picked !== null;
  const l = lesson(item.lesson);
  return '<div class="page-head">'+back+'<h1>Kiểm tra 24 duyên</h1><p class="meta" role="status">Câu '+(quiz.at+1)+'/'+quiz.items.length+' · đúng '+quiz.right+'</p></div>'+
    '<section class="panel review-card"><p class="meta">'+item.prompt+'</p><p class="'+(item.kind==='mechanism'?'review-question':'review-front')+'"'+(item.lang?' lang="'+item.lang+'"':'')+'>'+esc(item.question)+'</p>'+
    '<div class="review-options">'+item.options.map((option,index)=>'<button type="button" class="btn secondary'+
      (done&&option===item.answer?' right':done&&index===quiz.picked?' wrong':'')+'" data-action="review-pick" data-value="'+index+'"'+(done?' disabled':'')+'>'+esc(option)+
      (done&&option===item.answer?' ✓':done&&index===quiz.picked?' ✗':'')+'</button>').join('')+'</div>'+
    (done?'<div class="review-back"><p><strong>'+esc(l.vi)+'</strong> · <span lang="pi">'+esc(l.pali)+'</span>'+(ptOtherName(l)?' · bản in: '+esc(ptOtherName(l)):'')+'</p><p class="meta">'+esc(l.explain)+'</p><p class="meta">'+esc(l.compare)+'</p></div>'+
      '<div class="buttons review-grades"><button type="button" class="btn" data-action="review-quiz-next">'+(quiz.at+1<quiz.items.length?'Câu tiếp':'Xem kết quả')+'</button></div>':'')+
    '</section>';
}
function reviewClick(action, value) {
  const quiz = reviewView.quiz;
  if (action === 'show') reviewView.shown = true;
  else if (['again','hard','good'].includes(action)) {
    const id = reviewView.queue?.[0];
    if (!id || !reviewView.shown) return;
    const failedBefore = state.schedule[id]?.step === 0 && state.schedule[id].last === reviewDay();
    // Thẻ vừa quên trong phiên này, nhớ lại được thì hẹn ngày mai chứ không nhảy bậc.
    state.schedule[id] = reviewGrade(failedBefore ? {step:0} : state.schedule[id],action);
    reviewView.queue.shift();
    if (action === 'again') {
      reviewView.forgot++;
      reviewView.queue.splice(Math.min(4,reviewView.queue.length),0,id);
    }
    reviewView.shown = false;
    if (!save()) notify('Trình duyệt chưa lưu được lịch ôn.');
  } else if (action === 'add-all') {
    ptLessons.filter(l=>!state.schedule[conditionCardId(l.id)]).forEach((l,index)=>{
      state.schedule[conditionCardId(l.id)] = {step:0,due:reviewDayAfter(reviewDay(),Math.floor(index/6)),last:'',updated:studyTime()};
    });
    persist('Đã đưa các duyên vào lịch ôn.');
  } else if (action === 'pick') {
    if (!quiz || quiz.picked !== null) return;
    const item = quiz.items[quiz.at];
    quiz.picked = Number(value);
    if (item.options[quiz.picked] === item.answer) quiz.right++;
    else {
      quiz.wrong.push(item.lesson);
      state.schedule[conditionCardId(item.lesson)] = {...reviewGrade(null,'again'),last:''};
      save();
    }
  } else if (action === 'quiz-next') Object.assign(quiz,{at:quiz.at+1,picked:null});
  else if (action === 'quiz-new') reviewView.quiz = null;
  render();
  document.querySelector('.review-grades .btn:last-child, .review-options .btn:not(:disabled)')?.focus({preventScroll:true});
}
function reviewKey(event) {
  if (dialog.open || event.ctrlKey || event.metaKey || event.altKey || route().path !== '#/on-tap' || route().mode !== 'on' || !reviewView.queue?.length) return;
  if (event.target.closest?.('input,textarea,select,a')) return;
  const action = reviewView.shown ? {1:'again',2:'hard',3:'good'}[event.key] : event.key === ' ' ? 'show' : '';
  if (!action) return;
  event.preventDefault();
  reviewClick(action);
}

// ---------- Trang Hôm nay ----------

const shelfHomeLink = () => '<a href="#/tu-sach">'+icon('book')+'<span><strong>Tủ sách Theravāda</strong><small>Sách trong thư viện, theo tạng</small></span></a>';
function reviewHomeLink() {
  const due = reviewDue(reviewCards(),state.schedule).length;
  return '<a href="#/on-tap'+(due?'?muc=on':'')+'">'+icon('mark')+'<span><strong>'+(due?'Ôn '+due+' thẻ':'Ôn tập')+'</strong><small>'+
    (due?'Đến hạn hôm nay':reviewCards().length?'Hôm nay đã ôn xong':'Lưu thuật ngữ và ôn theo lịch')+'</small></span></a>';
}
const suttaHref = item => canonHref(areaById(item.area),chapterById(areaById(item.area),item.section),'',item.id);
function suttaResumeLink() {
  const last = state.lastSutta;
  if (!last || !areaById(last.area) || !chapterById(areaById(last.area),last.section)) return '';
  const done = state.suttas[last.id]?.done;
  return '<a href="'+esc(suttaHref(last))+'">'+icon('book')+'<span><strong>'+esc(last.code)+' · '+esc(last.title)+'</strong><small>'+
    (done?'Đã đọc, mở lại hoặc sang bài kế':'Đang đọc'+(last.page>1?', phần '+last.page:''))+'</small></span></a>';
}

// ---------- Đọc kinh: nhớ chỗ, đánh dấu, tìm nhanh ----------

function rememberSutta(mode, page) {
  const {area,section,query} = route();
  const id = query?.get('vb');
  const entry = document.querySelector('#canon-workspace')?.canonData?.entries.find(e=>e[entryAt.id]===id);
  if (!entry || !area || !section) return;
  const last = state.lastSutta;
  if (last?.id === id && last.mode === mode && last.page === page) return;
  state.lastSutta = {id,area:area.id,section:section.id,code:entry[entryAt.code],title:canonName(entry).slice(0,300),mode,page,updated:studyTime()};
  save();
}
const suttaDoneLabel = id => state.suttas[id]?.done ? 'Đã đọc ✓' : 'Đánh dấu đã đọc';
const suttaDoneButton = id => '<div class="buttons"><button type="button" class="btn secondary" data-action="canon-done" data-value="'+esc(id)+
  '" aria-pressed="'+Boolean(state.suttas[id]?.done)+'">'+suttaDoneLabel(id)+'</button></div>';
function toggleSuttaDone(id) {
  state.suttas[id] = {done:state.suttas[id]?.done ? '' : reviewDay(), updated:studyTime()};
  persist(state.suttas[id].done ? 'Đã đánh dấu đã đọc.' : 'Đã bỏ đánh dấu.');
  const button = document.querySelector('[data-action="canon-done"]');
  button.textContent = suttaDoneLabel(id);
  button.setAttribute('aria-pressed',String(Boolean(state.suttas[id].done)));
}

const suttaFinder = () => '<form id="sutta-finder" class="card sutta-finder" role="search"><label for="sutta-search">Mở nhanh một bài trong Tam tạng, Thanh Tịnh Đạo, Đại Phật Sử</label>'+
  '<input id="sutta-search" type="search" autocomplete="off" enterkeyhint="go" placeholder="Mã hoặc tên: MN 10, SN 22.59, niệm xứ, Paṭṭhāna"><div id="sutta-results" class="stack" aria-live="polite"></div></form>';
let suttaRequest = 0;
async function searchSuttas(text) {
  const mine = ++suttaRequest;
  const target = document.querySelector('#sutta-results');
  if (!target) return;
  if (text.trim().length < 2) { target.innerHTML = ''; return; }
  const places = researchAreas.filter(area=>textGroups.includes(area.group)).flatMap(area=>area.chapters.map(section=>({area,section})));
  if (!canonIndex.size) target.innerHTML = '<p class="meta">Đang tải mục lục…</p>';
  const lists = await Promise.allSettled(places.map(({section})=>loadCanonIndex(section.id)));
  if (mine !== suttaRequest || !target.isConnected) return;
  const query = new URLSearchParams({q:text});
  const found = lists.flatMap((list,index)=>list.status==='fulfilled'?canonFilter(list.value,query).map(entry=>({...places[index],entry})):[]);
  const wanted = normalize(text).replace(/\s+/g,'');
  const exact = ({entry}) => [entry[entryAt.id],entry[entryAt.code]].some(code=>normalize(code).replace(/\s+/g,'')===wanted);
  found.sort((a,b)=>Number(exact(b))-Number(exact(a)));
  const failed = lists.some(list=>list.status==='rejected');
  target.innerHTML = (found.slice(0,8).map(({area,section,entry})=>'<a class="source-item canon-entry" href="'+esc(canonHref(area,section,'',entry[entryAt.id]))+'"><span class="status canon-code">'+
    esc(entry[entryAt.code])+'</span><span><strong>'+esc(canonName(entry))+'</strong><small>'+esc([section.title,...canonAlternateNames(entry).slice(0,1)].join(' · '))+'</small></span>'+
    (state.suttas[entry[entryAt.id]]?.done?'<span class="canon-done" aria-label="Đã đọc">✓</span>':'')+'</a>').join('') || '<p class="empty">Không tìm thấy bài phù hợp.</p>')+
    (found.length>8?'<p class="meta">Còn '+(found.length-8).toLocaleString('vi-VN')+' bài nữa, gõ thêm để thu hẹp.</p>':'')+
    (failed?'<p class="meta">Một phần mục lục chưa tải được nên kết quả có thể thiếu.</p>':'');
}
