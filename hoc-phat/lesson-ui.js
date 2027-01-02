'use strict';

const dhammaTracks = {
  'tong-quan': {title:'Học Tam tạng từ đầu',desc:'Nắm cấu trúc các tạng và các giáo lý nền tảng trước khi đọc từng bài kinh hoặc luận.'},
  'abhidhamma': {title:'Giáo trình Vi diệu pháp',desc:'Từ bốn pháp chân đế đến tâm, tâm sở, sắc, lộ tâm và duyên hệ; sau đó tiếp cận các câu hỏi triết học.'}
};
const dhammaProgressKey = 'pochacco-library:hoc-phat:lessons:v1';
function dhammaHref(track,id) {
  return '#/'+track+(id?'?bai='+encodeURIComponent(id):'');
}
function dhammaProgress() {
  try {
    const values=JSON.parse(localStorage.getItem(dhammaProgressKey)||'[]');
    return Array.isArray(values)?[...new Set(values.filter(id=>dhammaLessons.some(l=>l.id===id)))]:[];
  } catch { return []; }
}
function dhammaToggle(id) {
  if (!dhammaLessons.some(l=>l.id===id)) return;
  const done=new Set(dhammaProgress());
  if(done.has(id))done.delete(id);else done.add(id);
  try {localStorage.setItem(dhammaProgressKey,JSON.stringify([...done]));}
  catch {notify('Trình duyệt chưa cho lưu tiến độ.');return;}
  render();
  document.querySelector('[data-action="dhamma-complete"]')?.focus({preventScroll:true});
}
function dhammaReadLinks(refs) {
  return refs.map(ref=>{
    if(ref==='@24-duyen') return '<a class="btn secondary" href="#/24-duyen">Học 24 duyên</a>';
    const [areaId,sectionId]=ref.split('/');
    const area=areaById(areaId);
    const section=sectionId?area&&chapterById(area,sectionId):null;
    if(!area || (sectionId&&!section)) return '';
    return '<a class="text-button" href="'+esc(researchHref(area,section,section?'van-ban':'muc-luc'))+'">'+esc(section?.title||area.title)+'</a>';
  }).join('');
}
function dhammaCourseCards() {
  const done=dhammaProgress();
  return '<div class="dhamma-cards">'+Object.entries(dhammaTracks).map(([track,info])=>{
    const list=dhammaLessons.filter(l=>l.track===track);
    const count=list.filter(l=>done.includes(l.id)).length;
    return '<a class="card dhamma-course-card" href="'+dhammaHref(track)+'"><span class="icon-tile">'+icon(track==='abhidhamma'?'layers':'book')+'</span><div><h3>'+esc(info.title)+'</h3><p>'+esc(info.desc)+'</p><p class="meta">'+list.length+' bài · '+count+' đã học</p>'+progressBar(count,list.length,info.title)+'</div></a>';
  }).join('')+'</div>';
}
function dhammaRelated(area,section) {
  const track=area.id==='vi-dieu-phap'?'abhidhamma':'tong-quan';
  const ref=area.id+(section?'/'+section.id:'');
  const matches=dhammaLessons.filter(l=>l.refs.includes(ref));
  if(!matches.length && !dhammaTracks[track])return '';
  return '<aside class="dhamma-related"><h3>Học kiến thức nền</h3><div class="dhamma-related-links">'+
    matches.slice(0,4).map(l=>'<a href="'+dhammaHref(l.track,l.id)+'">'+esc(l.title)+'</a>').join('')+
    '<a href="'+dhammaHref(track)+'">'+esc(dhammaTracks[track].title)+' →</a></div></aside>';
}
function dhammaPage(track,id) {
  const info=dhammaTracks[track],list=dhammaLessons.filter(l=>l.track===track),done=dhammaProgress();
  const count=list.filter(l=>done.includes(l.id)).length;
  const current=list.find(l=>l.id===id),next=list.find(l=>!done.includes(l.id))||list[0];
  const head='<div class="page-head"><a class="text-button" href="'+researchBase+'">← Tam tạng</a><h1>'+esc(info.title)+'</h1><p>'+esc(info.desc)+'</p></div>'+
    '<section class="card guide-progress"><p><strong>'+count+'/'+list.length+'</strong> bài đã học</p>'+progressBar(count,list.length,'Tiến độ giáo trình')+
    '<a class="btn" href="'+dhammaHref(track,next.id)+'">'+(count===list.length?'Ôn lại':count?'Học tiếp':'Bắt đầu')+'</a></section>';
  const listMarkup='<nav class="dhamma-lessons" aria-label="Danh mục bài học">'+list.map((l,i)=>
    '<a class="dhamma-lesson-link'+(l===current?' selected':'')+'" href="'+dhammaHref(track,l.id)+'"'+(l===current?' aria-current="page"':'')+'><span class="dhamma-number">'+String(i+1).padStart(2,'0')+'</span><span><strong>'+esc(l.title)+'</strong><small lang="pi">'+esc(l.pali)+'</small>'+(!current?'<span class="meta">'+esc(l.goal)+'</span>':'')+'</span>'+(done.includes(l.id)?'<span aria-label="Đã học">✓</span>':'')+'</a>').join('')+'</nav>';
  if(!current)return head+'<section class="panel"><h2>Danh mục bài học</h2>'+listMarkup+'</section><p class="meta">Tiến độ giáo trình được lưu trên trình duyệt này. Bài học diễn giải bằng lời mới; khi nghiên cứu, hãy kiểm chứng bằng các văn bản và ấn bản tham chiếu.</p>';
  const i=list.indexOf(current),prev=list[i-1],following=list[i+1],complete=done.includes(current.id);
  return head+'<div class="dhamma-layout"><aside class="card dhamma-aside"><h2>Danh mục bài học</h2>'+listMarkup+'</aside>'+
    '<article class="card dhamma-article"><header><p class="kicker">BÀI '+(i+1)+' / '+list.length+'</p><h2>'+esc(current.title)+'</h2><p class="dhamma-pali" lang="pi">'+esc(current.pali)+'</p><p>'+esc(current.goal)+'</p></header>'+
    '<section class="dhamma-visual"><h3>Sơ đồ kiến thức</h3>'+current.diagrams.map(diagramMarkup).join('')+'</section>'+
    '<section><h3>Kiến thức cốt lõi</h3><p>'+esc(current.body)+'</p></section>'+
    '<section class="dhamma-example"><h3>Ví dụ để hiểu</h3><p>'+esc(current.example)+'</p></section>'+
    '<section><h3>Tự kiểm tra</h3><p>'+esc(current.question)+'</p><details class="dhamma-answer"><summary>Xem lời giải</summary><p>'+esc(current.answer)+'</p></details></section>'+
    '<section><h3>Đọc và đối chiếu</h3><div class="dhamma-related-links">'+dhammaReadLinks(current.refs)+'</div><p class="meta">Tài liệu tham chiếu: <a class="text-button" href="'+esc(current.url)+'" target="_blank" rel="noopener noreferrer">'+esc(current.source)+'</a></p>'+
    (track==='abhidhamma'?'<p class="meta">Cẩm nang Abhidhammattha Saṅgaha, ấn bản do Bhikkhu Bodhi chủ biên. Phân biệt luận giải với chính văn bảy bộ. Sơ đồ là diễn giải sư phạm, không dùng làm nguyên văn trích dẫn.</p>':'<p class="meta">Sơ đồ học tập không thay thế văn bản kinh điển.</p>')+'</section>'+
    '<button class="btn '+(complete?'secondary':'')+'" type="button" data-action="dhamma-complete" data-value="'+esc(current.id)+'" aria-pressed="'+complete+'">'+(complete?'✓ Đã học · Bỏ đánh dấu':'Đánh dấu đã học')+'</button>'+
    '<nav class="buttons" aria-label="Chuyển bài">'+(prev?'<a class="btn secondary" href="'+dhammaHref(track,prev.id)+'">← Bài trước</a>':'')+
    '<a class="btn secondary" href="'+dhammaHref(track)+'">Danh mục</a>'+
    (following?'<a class="btn secondary" href="'+dhammaHref(track,following.id)+'">Bài tiếp theo →</a>':'')+'</nav></article></div>';
}

/** Đây là vị trí trong mục lục, không phải sơ đồ học thuyết riêng của văn bản. */
function canonLocationDiagram(area,section,entry,groupLabel) {
  const labels=[area.group==='Luận và sử truyện'?'Luận và sử truyện':area.title,section.title,groupLabel].filter(Boolean);
  const nodes=[...new Set(labels),entry[entryAt.code]+' · '+canonName(entry)];
  return '<figure class="canon-location"><figcaption><strong>Vị trí bài trong bộ</strong></figcaption><div class="sd sd-flow"><ol>'+
    nodes.map(node=>'<li><span>'+esc(node)+'</span></li>').join('')+'</ol></div>'+
    '<p class="meta">Đây là sơ đồ định vị văn bản; sơ đồ nội dung nằm trong phần tóm tắt hoặc bài học chuyên đề liên quan.</p></figure>';
}
