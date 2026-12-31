'use strict';

// Tóm tắt và sơ đồ cho từng văn bản trong Tam tạng. Dữ liệu dựng bằng tools/hoc-phat/dung-tom-tat.mjs.
const summaryIndex = new Map();
const summaryNothing = {own:{},group:{},en:{}};
function loadSummaries(sectionId) {
  if (!summaryIndex.has(sectionId)) summaryIndex.set(sectionId,fetch('tom-tat/'+encodeURIComponent(sectionId)+'.json.gz?v=3')
    .then(async response=>{
      if (!response.ok) throw new Error('Không tải được tóm tắt');
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return JSON.parse(new TextDecoder().decode(bytes));
      return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
    }).catch(()=>{summaryIndex.delete(sectionId);return summaryNothing;}));
  return summaryIndex.get(sectionId);
}

// Sơ đồ viết trên một dòng: "> Tiêu đề | a > b" (mạch), "o …" (vòng), ": Gốc | A = x; y" (cây), "vs Tiêu đề | A = x | B = y" (đối chiếu).
function parseDiagram(line) {
  const match = line.match(/^(>|o|:|vs) (.+)$/);
  if (!match) return null;
  const [title,...parts] = match[2].split(' | ').map(part=>part.trim());
  if (!title || !parts.length) return null;
  if (match[1] === '>' || match[1] === 'o') {
    const steps = parts.join(' > ').split(' > ').map(step=>step.trim()).filter(Boolean);
    return {kind:match[1] === 'o' ? 'cycle' : 'flow',title,steps};
  }
  return {kind:match[1] === 'vs' ? 'compare' : 'tree',title,branches:parts.map(part=>{
    const cut = part.indexOf(' = ');
    return cut < 0 ? {name:part,items:[]} : {name:part.slice(0,cut),items:part.slice(cut+3).split(';').map(item=>item.trim()).filter(Boolean)};
  })};
}
function summaryStep(step) {
  const cut = step.indexOf(': ');
  return cut > 0 && cut < 42 ? '<strong>'+esc(step.slice(0,cut))+':</strong> '+esc(step.slice(cut+2)) : esc(step);
}
function diagramMarkup(line) {
  const diagram = parseDiagram(line);
  if (!diagram) return '';
  const caption = '<figcaption>'+esc(diagram.title)+'</figcaption>';
  if (diagram.steps) return '<figure class="sd sd-'+diagram.kind+'">'+caption+'<ol>'+
    diagram.steps.map(step=>'<li><span>'+summaryStep(step)+'</span></li>').join('')+'</ol>'+
    (diagram.kind === 'cycle' ? '<p class="meta">↺ Còn vô minh và ái thì vòng này còn tiếp tục.</p>' : '')+'</figure>';
  return '<figure class="sd sd-'+diagram.kind+'">'+caption+'<ul class="sd-branches">'+diagram.branches.map(branch=>
    '<li'+(branch.items.length ? '' : ' class="sd-leaf"')+'><strong>'+esc(branch.name)+'</strong>'+
    (branch.items.length > 1 ? '<ul>'+branch.items.map(item=>'<li>'+esc(item)+'</li>').join('')+'</ul>' :
      branch.items.length ? '<p>'+esc(branch.items[0])+'</p>' : '')+'</li>').join('')+'</ul></figure>';
}
function summaryBody([text,diagrams,terms],id) {
  const termMap = !diagrams.length && terms.length ? '<figure class="sd sd-tree"><figcaption>Thuật ngữ chính trong phần tóm tắt</figcaption><ul class="sd-branches">'+terms.map(([pali,meaning])=>'<li><strong lang="pi">'+esc(pali)+'</strong><p>'+esc(meaning)+'</p></li>').join('')+'</ul></figure>' : '';
  return '<p class="summary-text">'+esc(text)+'</p>'+diagrams.map(diagramMarkup).join('')+termMap+
    (terms.length ? '<div class="summary-terms"><dl>'+terms.map(([pali,meaning])=>'<div><dt lang="pi">'+esc(pali)+'</dt><dd>'+esc(meaning)+'</dd></div>').join('')+'</dl>'+
      (id ? '<button type="button" class="text-button" data-action="summary-words" data-value="'+esc(id)+'">Đưa '+(terms.length > 1 ? terms.length+' thuật ngữ' : 'thuật ngữ')+' vào Ôn tập</button>' : '')+'</div>' : '');
}
const summaryGroup = (summaries,group) => summaries.group[group] ?? summaries.whole;
const summaryNote = '<p class="meta summary-note">Tóm tắt biên soạn để học, có thể có chỗ chưa trọn. Khi trích dẫn, hãy đối chiếu với chính văn.</p>';

function summaryPanel(summaries,entry,groupLabel) {
  const id = entry[entryAt.id];
  const own = summaries.own[id];
  const shared = summaryGroup(summaries,entry[entryAt.group]);
  const english = summaries.en[id];
  if (!own && !shared && !english) return '';
  const intro = english ? '<details class="summary-more"><summary>Lời giới thiệu bài này của SuttaCentral (tiếng Anh)</summary><p lang="en">'+esc(english)+'</p></details>' : '';
  const wide = shared ? '<p class="status warn">Tóm tắt chung của '+esc(groupLabel||'cả nhóm')+'</p>' : '';
  return '<details class="panel summary-panel" open><summary><h3>Tóm tắt và sơ đồ</h3></summary>'+
    (own ? summaryBody(own,id)+(own[1].length?'':'<p class="meta">Bài này có tóm tắt riêng nhưng chưa có sơ đồ nội dung riêng.</p>')+intro+(shared ? '<details class="summary-more"'+(own[1].length ? '' : ' open')+'><summary>Bài này nằm ở đâu: '+esc(groupLabel)+'</summary>'+summaryBody(shared)+'</details>' : '') :
      '<p class="meta">Bài này chưa có tóm tắt riêng.</p>'+(english ? '<p lang="en" class="summary-english">'+esc(english)+'</p><p class="meta">Lời giới thiệu của SuttaCentral (CC0).</p>' : '')+
      (shared ? wide+summaryBody(shared) : ''))+summaryNote+'</details>';
}
function summaryOverview(summaries,groupId,label) {
  const shared = groupId ? summaries.group[groupId] : summaries.whole;
  return shared ? '<details class="panel summary-panel"><summary><h3>Tóm tắt và sơ đồ: '+esc(label)+'</h3></summary>'+summaryBody(shared)+summaryNote+'</details>' : '';
}
function addSummaryWords(id,button) {
  const workspace = document.querySelector('#canon-workspace');
  const terms = workspace?.canonSummaries?.own[id]?.[2] ?? [];
  const entry = workspace?.canonData?.entries.find(item=>item[entryAt.id] === id);
  const fresh = terms.filter(([term,meaning])=>!state.words.some(w=>normalize(w.term) === normalize(term) && normalize(w.meaning) === normalize(meaning)));
  for (const [term,meaning] of fresh) state.words.unshift({id:newRecordId(),term,meaning,english:'',note:'',
    source:entry ? entry[entryAt.code]+' · '+canonName(entry) : id,url:'',updated:studyTime()});
  if (fresh.length) persist('Đã thêm '+fresh.length+' thuật ngữ vào Ôn tập.');
  button.disabled = true;
  button.textContent = fresh.length ? 'Đã đưa vào Ôn tập' : 'Các thuật ngữ này đã có trong Ôn tập';
}
