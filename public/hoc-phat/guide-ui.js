'use strict';

const canonSections = () => researchAreas.filter(area=>textGroups.includes(area.group)).flatMap(area=>area.chapters.map(section=>({area,section})));
const canonPlace = id => canonSections().find(({section})=>section.id === sectionOfText(id));
const textHref = id => { const {area,section} = canonPlace(id); return canonHref(area,section,'',id); };
const isRead = id => Boolean(state.suttas[id]?.done);
const guideNext = () => guideSteps.find(step=>!isRead(step.id));
const guideDone = () => guideSteps.filter(step=>isRead(step.id)).length;
const progressBar = (value,total,label) => '<div class="progress" role="progressbar" aria-label="'+esc(label)+'" aria-valuemin="0" aria-valuemax="'+total+'" aria-valuenow="'+value+'"><span style="width:'+(value/total*100)+'%"></span></div>';

// ---------- Hôm nay ----------

const homeRow = (href,glyph,title,detail) => '<a href="'+esc(href)+'">'+icon(glyph)+'<span><strong>'+esc(title)+'</strong><small>'+esc(detail)+'</small></span></a>';
function lastSuttaPlace() {
  const last = state.lastSutta;
  const area = last && areaById(last.area);
  return area && chapterById(area,last.section) ? {...last, href:suttaHref(last), done:isRead(last.id)} : null;
}
function homeHero() {
  const last = lastSuttaPlace();
  const step = guideNext();
  const hero = !last ? (step
    ? {kicker:'BẮT ĐẦU TỪ ĐÂY',title:step.title,text:step.why,href:textHref(step.id),label:'Đọc bài này'}
    : {kicker:'LỘ TRÌNH',title:'Đã đọc hết 30 bài',text:'Chọn một bộ để đọc tiếp.',href:researchBase,label:'Mở Tam tạng'})
    : last.done && step && guideSteps.some(item=>item.id === last.id) ? {kicker:'BÀI KẾ TRONG LỘ TRÌNH',title:step.title,text:step.why,href:textHref(step.id),label:'Đọc bài này'}
    : last.done ? {kicker:'VỪA ĐỌC XONG '+last.code,title:'Sang bài kế tiếp',text:last.title,href:last.href,label:'Mở bài kế',next:true}
      : {kicker:'ĐANG ĐỌC · '+last.code,title:last.title,text:last.page>1?'Bạn dừng ở phần '+last.page+'.':'',href:last.href,label:'Đọc tiếp'};
  return '<section class="hero"><div class="hero-copy"><div class="kicker">'+esc(hero.kicker)+'</div><h2>'+esc(hero.title)+'</h2>'+(hero.text?'<p>'+esc(hero.text)+'</p>':'')+
    '<a class="btn" href="'+esc(hero.href)+'"'+(hero.next?' data-next-text="'+esc(last.id)+'"':'')+'>'+icon('book')+hero.label+'</a></div>'+art()+'</section>';
}
/** Bài kế nằm trong mục lục, nên điền sau để trang hiện ngay. */
async function fillNextText() {
  const link = document.querySelector('[data-next-text]');
  if (!link) return;
  const id = link.dataset.nextText;
  try {
    const {entries} = await loadCanonIndex(sectionOfText(id));
    const next = entries[entries.findIndex(entry=>entry[entryAt.id] === id)+1];
    if (!link.isConnected) return;
    const copy = link.parentElement;
    if (!next) { copy.querySelector('h2').textContent = 'Đã hết bộ này'; link.href = researchBase; link.lastChild.textContent = 'Chọn bộ khác'; return; }
    link.href = textHref(next[entryAt.id]);
    copy.querySelector('h2').textContent = canonName(next);
    copy.querySelector('p').textContent = 'Bài kế: '+next[entryAt.code];
  } catch {}
}
function homePage() {
  const due = reviewDue(reviewCards(),state.schedule).length;
  const step = guideNext();
  const lessons = ptProgress().length;
  const reading = studyResumeReading();
  return '<div class="page-head"><h1>Hôm nay</h1></div>'+
    '<div class="intro-grid">'+homeHero()+'<section class="card queue"><h2>Việc học</h2>'+
      homeRow('#/on-tap'+(due?'?muc=on':''),'mark',due?'Ôn '+due+' thẻ':'Ôn tập',due?'Đến hạn hôm nay':reviewCards().length?'Hôm nay đã ôn xong':'Lưu thuật ngữ để ôn theo lịch')+
      homeRow('#/lo-trinh','layers','Lộ trình '+guideSteps.length+' bài',step?guideDone()+'/'+guideSteps.length+' · kế tiếp: '+step.title:'Đã đọc đủ')+
      homeRow('#/pali','lang','Học tiếng Pāli','Ngữ pháp, nguồn số hóa, ghép thẻ và xếp câu')+
      homeRow('#/vui-hoc','play','Vừa học vừa chơi','Hỏi đáp, ghép thẻ Pāli và nhập vai')+
      homeRow('#/24-duyen','leaf','24 duyên',lessons+'/24 bài đã học')+
      (reading && !reading.builtIn?homeRow(readingHref(reading.id),'file',reading.title,'Bài đọc của bạn'):'')+
    '</section></div>'+suttaFinder()+
    '<section><div class="section-head"><h2>Đọc Tam tạng</h2><a class="text-button" href="'+researchBase+'">Xem tất cả</a></div>'+canonCards(['tang-kinh','luan-su'])+'</section>';
}

// ---------- Tam tạng ----------

function canonCards(areaIds) {
  const counts = readingCounts(state.suttas);
  return '<div class="canon-cards">'+canonSections().filter(({area})=>areaIds.includes(area.id)).map(({area,section})=>{
    const done = counts[section.id] || 0;
    const total = canonTotals[section.id];
    return '<a class="card canon-card" href="'+esc(researchHref(area,section,'van-ban'))+'"><h3>'+section.title+'</h3><p class="kicker">'+section.pali+'</p>'+
      '<p class="meta">'+(done?'Đã đọc '+done.toLocaleString('vi-VN')+'/':'')+total.toLocaleString('vi-VN')+' '+canonUnitShort(area)+'</p>'+(done?progressBar(done,total,'Tiến độ '+section.title):'')+'</a>';
  }).join('')+'</div>';
}
const canonUnitShort = area => area.id === 'tang-kinh' ? 'bài' : 'mục';
function canonLanding() {
  return '<div class="page-head"><h1>Tam tạng</h1><p>Học kiến thức nền trước, hoặc tra từng văn bản và đọc sơ đồ cùng chánh văn.</p></div>'+dhammaCourseCards()+suttaFinder()+
    '<a class="card row-link guide-link" href="#/lo-trinh"><span class="icon-tile">'+icon('leaf')+'</span><div><h3>Chưa biết đọc từ đâu?</h3><p>Lộ trình '+guideSteps.length+' bài cốt lõi'+(guideDone()?', bạn đã đọc '+guideDone()+' bài':'')+'</p></div></a>'+
    ['tang-kinh','luan-su','tang-luat','vi-dieu-phap'].map(id=>{
      const area = areaById(id);
      return '<section><div class="section-head"><h2>'+(id==='luan-su'?area.group:area.title)+'</h2><a class="text-button" href="'+researchHref(area,null,'tai-lieu')+'">Tài liệu</a></div>'+canonCards([id])+'</section>';
    }).join('');
}

// ---------- Lộ trình ----------

function guidePage() {
  const next = guideNext();
  return '<div class="page-head"><h1>Lộ trình '+guideSteps.length+' bài</h1><p>Các bài kinh cốt lõi, đi từ đời sống hằng ngày tới giải thoát. Thứ tự do Claude đề xuất, bạn có thể đọc bài nào trước cũng được.</p></div>'+
    '<a class="text-button" href="#/thoi-duc-phat">Nhập vai theo 30 bài kinh →</a><section class="card guide-progress"><p><strong>'+guideDone()+'/'+guideSteps.length+'</strong> bài đã đọc</p>'+progressBar(guideDone(),guideSteps.length,'Tiến độ lộ trình')+
    (next?'<a class="btn" href="'+esc(textHref(next.id))+'">'+(guideDone()?'Đọc bài kế':'Bắt đầu')+'</a>':'')+'</section>'+
    guideStages.map(([stage,items],index)=>'<section><div class="section-head"><h2>'+(index+1)+'. '+stage+'</h2></div><ol class="guide-list">'+items.map(([id,title,why])=>
      '<li><a class="source-item guide-step'+(next?.id===id?' is-next':'')+'" href="'+esc(textHref(id))+'"><span class="status canon-code">'+esc(canonCodeLabel(id))+'</span><span><strong>'+esc(title)+'</strong><small>'+esc(why)+'</small></span>'+
      (isRead(id)?'<span class="canon-done" aria-label="Đã đọc">✓</span>':'')+'</a></li>').join('')+'</ol></section>').join('');
}
const canonCodeLabel = id => id.replace(/^[a-z]+/,family=>family.length>2?family[0].toUpperCase()+family.slice(1)+' ':family.toUpperCase()+' ').replace('UD ','Ud ');
/** Đang đọc một bài trong lộ trình thì chỉ sang bài kế của lộ trình. */
function guideNeighbor(id) {
  const at = guideSteps.findIndex(step=>step.id === id);
  if (at < 0) return '';
  const next = guideSteps[at+1];
  return sutraJourney.entry(id)+'<div class="card row-link guide-link"><div><h3>Bài '+(at+1)+'/'+guideSteps.length+' trong lộ trình</h3><p>'+(next?'Kế tiếp: '+esc(next.title):'Đây là bài cuối của lộ trình.')+'</p></div>'+
    '<a class="btn secondary" href="'+(next?esc(textHref(next.id)):'#/lo-trinh')+'">'+(next?'Bài kế trong lộ trình':'Xem lộ trình')+'</a></div>';
}

// ---------- Ghi chép ở mọi mảng ----------

function notebookPage() {
  const place = item => { const area = areaById(item.area); return area && {area,section:chapterById(area,item.section)}; };
  const rows = (items,tab,detail) => items.filter(place).sort((a,b)=>String(b.updated).localeCompare(String(a.updated))).map(item=>{
    const {area,section} = place(item);
    return '<a class="source-item notebook-item" href="'+esc(researchHref(area,section,tab))+'"><strong>'+esc(item.title)+'</strong><small>'+esc([section?.title||area.title,detail(item)].filter(Boolean).join(' · '))+'</small>'+
      (item.note?'<span class="study-clamp">'+esc(item.note)+'</span>':'')+'</a>';
  }).join('');
  const notes = rows(state.researchJournal,'nhat-ky',item=>item.date.split('-').reverse().join('/'));
  const sources = rows(state.researchSources,'tai-lieu',item=>item.detail);
  return studyHeader('Ghi chép','')+
    '<section><div class="section-head"><h2>Ghi chú và nhật ký</h2><span class="meta">'+state.researchJournal.length+'</span></div><div class="stack">'+(notes||studyEmpty('Chưa có ghi chú. Khi đọc một bộ kinh, mở “Ghi chú nghiên cứu” để thêm.'))+'</div></section>'+
    '<section><div class="section-head"><h2>Nguồn đã lưu</h2><span class="meta">'+state.researchSources.length+'</span></div><div class="stack">'+(sources||studyEmpty('Chưa có nguồn. Mở “Tài liệu” trong một bộ kinh để thêm.'))+'</div></section>';
}

// ---------- Nhớ chỗ cuộn khi bấm quay lại ----------

const scrollKeep = {key:'',wanted:null,places:{}};
try { scrollKeep.places = JSON.parse(sessionStorage.getItem('pochacco-library:hoc-phat:scroll')) || {}; } catch {}
history.scrollRestoration = 'manual';
/** Mục lịch sử mới chưa có khóa; quay lại thì khóa cũ vẫn còn và trả về chỗ đã cuộn. */
function openScrollPlace() {
  const known = history.state?.scrollKey;
  scrollKeep.key = known || newRecordId();
  if (!known) history.replaceState({...history.state,scrollKey:scrollKeep.key},'');
  scrollKeep.wanted = known ? scrollKeep.places[known] ?? null : null;
  return scrollKeep.wanted !== null;
}
function restoreScrollPlace() {
  if (scrollKeep.wanted === null) return;
  if (document.documentElement.scrollHeight-innerHeight < scrollKeep.wanted-4) return;
  const top = scrollKeep.wanted;
  scrollKeep.wanted = null;
  window.scrollTo(0,top);
}
window.addEventListener('scroll',()=>{ if (scrollKeep.wanted === null && scrollKeep.key) scrollKeep.places[scrollKeep.key] = Math.round(scrollY); },{passive:true});
for (const type of ['wheel','touchmove','keydown']) window.addEventListener(type,()=>{ scrollKeep.wanted = null; },{passive:true});
window.addEventListener('pagehide',()=>{
  const recent = Object.entries(scrollKeep.places).slice(-80);
  try { sessionStorage.setItem('pochacco-library:hoc-phat:scroll',JSON.stringify(Object.fromEntries(recent))); } catch {}
});
