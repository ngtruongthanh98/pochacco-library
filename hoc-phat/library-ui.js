'use strict';

/* Nối Học Phật với kho sách của thư viện. Chỉ lấy sách thuộc mục "Phật giáo Nguyên thủy" (Theravāda).
   Đọc bằng phiên đăng nhập Thư viện; bản rút gọn chỉ lưu lâu dài khi đã chọn "Ghi nhớ trên thiết bị này". */

const theravadaCategory = 'pg-nguyen-thuy';
const libraryKey = 'pochacco-library:hoc-phat:library';
const library = {status:'idle', books:[], texts:new Map(), error:''};

// Mẫu khớp thử trên nhan đề có dấu, rồi trên bản bỏ dấu (cho thuật ngữ Pāḷi).
const libraryRules = {
  'truong-bo':/trường bộ|digha/, 'trung-bo':/trung bộ|majjhima/, 'tuong-ung-bo':/tương ưng bộ|samyutta|chuyển pháp luân/, 'tang-chi-bo':/tăng chi|anguttara/,
  'tieu-bo':/tiểu bộ|pháp cú|dhammapada|tiền thân|jataka|trưởng lão ni kệ|trưởng lão tăng kệ|mi tiên|milinda|khuddaka/,
  'thanh-tinh-dao':/thanh tịnh đạo|visuddhimagga/, 'dai-phat-su':/đại phật sử|buddhavamsa/, 'luan-su':/thanh tịnh đạo|visuddhimagga|đại phật sử/,
  'tang-kinh':/trường bộ|trung bộ|tương ưng bộ|tăng chi|tiểu bộ|pháp cú|tiền thân|jataka|ni kệ|mi tiên|chuyển pháp luân|bài kinh phật|kinh điển pāli|tam tạng|nikaya/,
  'tang-luat':/luật|vinaya|kathina|ngũ giới|pháp hành giới/,
  'phap-tu':/pháp tụ|dhammasangani/, 'phan-tich':/bộ phân tích|vibhanga/, 'chat-ngu':/chất ngữ|dhatukatha/, 'nhan-che-dinh':/nhân chế định|puggalapannatti/,
  'ngu-tong':/ngữ tông|kathavatthu/, 'song-doi':/song đối|yamaka/, 'vi-tri':/bộ vị trí|patthana|duyên hệ|duyên trợ/,
  'vi-dieu-phap':/abhidhamma|vi diệu pháp|vô tỷ pháp|thắng pháp|a-tỳ-đàm|siêu lý|diệu pháp lý hợp|lộ trình tâm|duyên hệ|duyên trợ|duyên khởi/,
  'thien-chi':/thiền định|nhập tức|anapanasati|hướng dẫn thiền|thiết yếu để tu tập thiền|thanh tịnh đạo|thiền trong kinh|ánh sáng của tuệ|pháp tu tiến/,
  'thien-quan':/thiền tuệ|thiền quán|minh sát|niệm xứ|vipassana|hướng dẫn thiền|thiết yếu để tu tập thiền|thanh tịnh đạo|thiền trong kinh|ánh sáng của tuệ|pháp tu tiến/,
  pali:/ngữ pháp p|(tự|từ) điển|hàm thụ|pāli căn bản|giáo trình pā[lḷ]i|anh ngữ phật học/,
  'viet-nam':/khmer|khơ me|nam tông|ni tổ|nữ tu theravāda|nam bộ|tịnh sự và tầm ảnh hưởng/,
};
const libraryFits = (book, key) => libraryRules[key]?.test(book.match);
const libraryShelves = [
  ['tang-kinh','Tạng Kinh và chú giải'],['vi-dieu-phap','Tạng Vi diệu pháp'],['tang-luat','Luật và giới'],
  ['thien','Thiền chỉ và thiền quán'],['pali','Học Pāli và tra cứu'],['viet-nam','Theravāda ở Việt Nam và Khmer Nam Bộ'],['khac','Giáo pháp và đời sống tu học'],
];
/** Mỗi cuốn vào một ngăn: xét từ mục hẹp tới mục rộng. */
function libraryShelf(book) {
  for (const key of ['pali','viet-nam','vi-dieu-phap']) if (libraryFits(book,key)) return key;
  if (libraryFits(book,'thien-chi') || libraryFits(book,'thien-quan') || book.meditation) return 'thien';
  return ['tang-luat','tang-kinh'].find(key=>libraryFits(book,key)) || 'khac';
}

function compactBook(b) {
  const name = n => n.literal || [n.family,n.given].filter(Boolean).join(' ');
  const people = [...(b.authors || b.editors || []).map(name), ...(b.translators || []).map(n=>name(n)+' dịch')];
  const words = [b.title,b.subtitle,b.originalTitle,b.series,...(b.subjects || [])].filter(Boolean).join(' · ');
  return {id:b.id, title:b.title, volume:b.volume || '', people, publisher:b.publisher || '', year:b.year || '',
    match:words.normalize('NFC').toLowerCase()+' '+normalize(words), meditation:b.categories.includes('pg-thien-hoc'), owned:b.status !== 'wishlist',
    print:b.holdings.some(h=>h.kind==='print'), shelf:b.holdings.find(h=>h.kind==='print')?.location || '',
    files:b.holdings.flatMap((h,at)=>h.kind==='ebook' && h.fileId ? [{at,id:h.fileId}] : [])};
}
/** Danh mục đã tải ở trang Thư viện (IndexedDB), để khỏi tải lại. */
function cachedShard(sha) {
  return new Promise(resolve=>{
    try {
      const request = indexedDB.open('pochacco-library',1);
      // Chưa từng mở Thư viện trên máy này: hủy, đừng tạo kho rỗng.
      request.onupgradeneeded = () => request.transaction.abort();
      request.onerror = () => resolve(null);
      request.onsuccess = () => {
        const db = request.result;
        try {
          const get = db.transaction('shards').objectStore('shards').get(sha);
          get.onsuccess = () => { db.close(); resolve(Array.isArray(get.result) ? get.result : null); };
          get.onerror = () => { db.close(); resolve(null); };
        } catch { db.close(); resolve(null); }
      };
    } catch { resolve(null); }
  });
}
const libraryStore = () => {
  try { return localStorage.getItem('pochacco-library:session') ? localStorage : sessionStorage; } catch { return null; }
};
async function loadLibrary() {
  const session = syncSession();
  if (!session) {
    library.status = 'login';
    try { localStorage.removeItem(libraryKey); sessionStorage.removeItem(libraryKey); } catch {}
    fillLibrary();
    return;
  }
  const scope = session.owner+'/'+session.repo+'@'+(session.branch || 'main');
  let saved = {};
  try { saved = JSON.parse(libraryStore().getItem(libraryKey)) || {}; } catch {}
  if (saved.scope !== scope || saved.v !== 1) saved = {scope,v:1,shards:{},texts:[]};
  const use = () => {
    library.books = Object.values(saved.shards).flatMap(shard=>shard.books)
      .sort((a,b)=>a.title.localeCompare(b.title,'vi',{numeric:true}) || a.volume.localeCompare(b.volume,'vi',{numeric:true}));
    library.texts = new Map(saved.texts);
    library.status = 'ready';
    fillLibrary();
  };
  if (Object.keys(saved.shards).length) use();
  else { library.status = 'loading'; fillLibrary(); }
  try {
    const ref = '?ref='+encodeURIComponent(session.branch || 'main');
    const [catalog,texts] = await Promise.all([syncApi(session,'contents/catalog'+ref),syncApi(session,'contents/texts'+ref)]);
    if (!catalog.ok) throw new Error('Không đọc được danh mục (HTTP '+catalog.status+').');
    const files = (await catalog.json()).filter(f=>/^books-\d+\.json$/.test(f.name));
    const shards = await Promise.all(files.map(async file=>{
      const old = saved.shards[file.path];
      if (old?.sha === file.sha) return [file.path,old];
      let rows = await cachedShard(file.sha);
      if (!rows) {
        const blob = await syncApi(session,'git/blobs/'+file.sha,{raw:true});
        if (!blob.ok) throw new Error('Không đọc được danh mục (HTTP '+blob.status+').');
        rows = await blob.json();
      }
      return [file.path,{sha:file.sha, books:rows.filter(b=>b.categories?.includes(theravadaCategory)).map(compactBook)}];
    }));
    saved.shards = Object.fromEntries(shards);
    if (texts.ok) saved.texts = (await texts.json()).filter(f=>f.name.endsWith('.json.gz')).map(f=>[f.name.slice(0,-8),f.sha]);
    try { libraryStore().setItem(libraryKey,JSON.stringify(saved)); } catch {}
    library.error = '';
    use();
  } catch (error) {
    library.error = error instanceof TypeError ? 'Không có kết nối mạng.' : error.message;
    if (library.status !== 'ready') library.status = 'error';
    fillLibrary();
  }
}

// ---------- Hiển thị ----------

const appHref = path => '../#/'+path;
const bookHref = book => appHref('sach/'+encodeURIComponent(book.id));
const findHref = (text, scope = 'loai:'+theravadaCategory) => appHref('tim-trong-sach?'+new URLSearchParams({trong:scope,...(text?{tu:text}:{})}));
const bookLine = book => [book.people.join(', '),book.publisher,book.year].filter(Boolean).join(' · ');

function libraryBook(book) {
  const read = book.files.find(f=>library.texts.has(f.id)) || book.files[0];
  return '<article class="source-item library-book"><div><h3><a href="'+esc(bookHref(book))+'">'+esc(book.title)+(book.volume&&!book.title.includes(book.volume)?' · '+esc(book.volume):'')+'</a></h3>'+
    '<p class="meta">'+esc(bookLine(book))+'</p><p class="library-tags">'+
    (book.print?'<span class="status">'+(book.owned?'Bản giấy'+(book.shelf?' · kệ '+esc(book.shelf):''):'Muốn mua')+'</span>':'')+
    (read?'<a class="text-button" href="'+esc(bookHref(book))+'/doc/'+read.at+'">Đọc</a>':'')+
    (book.files.some(f=>library.texts.has(f.id))?'<a class="text-button" href="'+esc(findHref('','sach:'+book.id))+'">Tìm trong sách</a>':'')+'</p></div></article>';
}
/** Đại Phật Sử: "2:171" là tập 2, trang 171. Mở đúng trang ấy trong sách của thư viện. */
function chronicleLink(place) {
  const [volume,page] = place.split(':');
  const where = 'Tập '+volume+', trang '+page;
  if (library.status !== 'ready') return '<p class="meta">'+esc(where)+' của bản dịch Tỳ khưu Minh Huệ.</p>'+libraryNotice();
  const book = library.books.find(b=>b.match.includes('đại phật sử') && b.volume.toUpperCase() === volume);
  const file = book && (book.files.find(f=>library.texts.has(f.id)) || book.files[0]);
  if (!file) return '<p class="meta">'+esc(where)+'. Thư viện chưa có tệp của tập này.</p>';
  return '<div class="buttons"><a class="btn" data-open-page="'+esc(page)+'" data-file="'+esc(file.id)+'" href="'+esc(bookHref(book))+'/doc/'+file.at+'">Đọc '+esc(where.replace('Tập','tập'))+'</a>'+
    (library.texts.has(file.id)?'<a class="btn secondary" href="'+esc(findHref('','sach:'+book.id))+'">Tìm trong tập này</a>':'')+'</div><p class="meta">Mở bằng trình đọc sách của Thư viện, cần đăng nhập.</p>';
}
/** Chỗ chờ: điền sau khi có danh mục, để trang hiện ngay. */
const libraryBox = (key, title, term = '') => '<section class="source-list library-box" data-library="'+esc(key)+'" data-title="'+esc(title)+'" data-term="'+esc(term)+'"></section>';
const libraryNotice = () => ({
  login:'<p class="meta">Hãy <a class="text-button" href="../">đăng nhập Thư viện</a> để thấy sách Theravāda bạn đang có.</p>',
  loading:'<p class="meta" role="status">Đang xem kho sách…</p>', idle:'<p class="meta" role="status">Đang xem kho sách…</p>',
  error:'<p class="meta">Chưa xem được kho sách. '+esc(library.error)+'</p>'+btn('Thử lại','library-retry'),
}[library.status]);
function fillLibrary() {
  for (const box of document.querySelectorAll('.library-box')) {
    const {library:key,title,term} = box.dataset;
    const head = '<div class="head-split"><h3>'+esc(title)+'</h3><a class="text-button" href="#/tu-sach">Tủ sách Theravāda</a></div>';
    if (library.status !== 'ready') { box.innerHTML = head+libraryNotice(); continue; }
    const books = library.books.filter(book=>libraryFits(book,key));
    box.innerHTML = head+(books.slice(0,6).map(libraryBook).join('') || '<p class="empty">Chưa có sách nào về phần này.</p>')+
      (books.length>6?'<details><summary>Xem thêm '+(books.length-6)+' cuốn</summary>'+books.slice(6).map(libraryBook).join('')+'</details>':'')+
      (term?'<p class="library-find">'+term.split('|').map(t=>'<a class="btn secondary" href="'+esc(findHref(t))+'">Tìm “'+esc(t)+'” trong sách</a>').join('')+'</p>':'');
  }
  for (const box of document.querySelectorAll('[data-chronicle]')) box.innerHTML = chronicleLink(box.dataset.chronicle);
  const passage = document.querySelector('#pt-tinh-su');
  if (passage && !passage.querySelector('blockquote') && library.status==='ready') fillConditionPassage(ptLessons.find(l=>l.id===route().id) || ptLessons[0]);
  const shelf = document.querySelector('#library-shelf');
  if (shelf) { shelf.innerHTML = libraryShelfList(); restoreScrollPlace(); }
  const pick = document.querySelector('[data-library-pick]');
  if (pick && pick.options.length < 2) pick.innerHTML = libraryOptions();
}
let libraryQuery = '';
function libraryShelfList() {
  if (library.status !== 'ready') return libraryNotice();
  const words = normalize(libraryQuery).split(/\s+/).filter(Boolean);
  const books = library.books.filter(book=>{
    const text = book.match+' '+normalize(book.people.join(' ')+' '+book.publisher);
    return words.every(word=>text.includes(word));
  });
  if (!books.length) return studyEmpty('Không có cuốn nào có tên này. Bấm “Tìm trong nội dung” để tìm trong lòng sách.');
  return '<p class="meta" role="status">'+books.length+' cuốn</p>'+libraryShelves.map(([key,title])=>{
    const row = books.filter(book=>libraryShelf(book)===key);
    return row.length?'<details class="panel library-row"'+(words.length||row.length<=12?' open':'')+'><summary><h2>'+title+'</h2><span class="meta">'+row.length+' cuốn</span></summary><div class="library-grid">'+row.map(libraryBook).join('')+'</div></details>':'';
  }).join('');
}
function shelfPage() {
  return '<div class="page-head"><h1>Tủ sách Theravāda</h1><p>Sách mục Phật giáo Nguyên thủy trong thư viện của bạn, xếp theo tạng và theo việc học.</p></div>'+
    '<form id="library-find" class="card sutta-finder" role="search"><label for="library-search">Tìm sách</label><div class="library-find-row"><input id="library-search" type="search" enterkeyhint="search" placeholder="Tên sách, tác giả, hoặc cụm từ" value="'+esc(libraryQuery)+'"><button class="btn" type="submit">Tìm trong nội dung</button></div>'+
    '<p class="meta">Danh sách lọc theo tên khi bạn gõ. Bấm nút để tìm chính cụm từ ấy trong lòng sách.</p></form><div id="library-shelf" class="stack">'+libraryShelfList()+'</div>';
}

// ---------- Chọn nguồn từ thư viện khi thêm nguồn cho đề tài ----------

const libraryOptions = () => '<option value="">'+(library.status==='ready'?'Tự nhập, hoặc chọn một cuốn…':'Đang xem kho sách…')+'</option>'+
  library.books.map(book=>'<option value="'+esc(book.id)+'">'+esc([book.title+(book.volume&&!book.title.includes(book.volume)?' · '+book.volume:''),book.year].filter(Boolean).join(' · '))+'</option>').join('');
const libraryPicker = () => syncSession() ? '<label>Chọn từ thư viện<select data-library-pick>'+libraryOptions()+'</select></label>' : '';
function libraryPicked(select) {
  const book = library.books.find(b=>b.id===select.value);
  if (!book) return;
  const fields = select.form.elements;
  fields.title.value = book.title.slice(0,160);
  fields.detail.value = bookLine(book).slice(0,240);
  fields.url.value = new URL(bookHref(book),location.href).href;
}

// ---------- Đoạn dịch của Trưởng lão Tịnh Sự, đọc từ tệp sách trong thư viện ----------

const libraryTexts = new Map();
function libraryText(fileId) {
  if (!libraryTexts.has(fileId)) {
    const loading = (async()=>{
      const response = await syncApi(syncSession(),'git/blobs/'+library.texts.get(fileId),{raw:true});
      if (!response.ok) throw new Error('HTTP '+response.status);
      return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json();
    })().catch(error=>{ libraryTexts.delete(fileId); throw error; });
    libraryTexts.set(fileId,loading);
  }
  return libraryTexts.get(fileId);
}
/** Đoạn đánh số n+1 trong Phần giải thích duyên (Paccayavibhaṅgavāra), trang 9 tới 14. */
function conditionPassage(text, number) {
  const pages = text.text.split('\f');
  const from = text.pages.findIndex(([pdf])=>pdf===ptPrinted.first);
  const to = text.pages.findIndex(([pdf])=>pdf===ptPrinted.last);
  if (from < 0 || to < from) return '';
  const body = pages.slice(from,to+1).join('\n');
  const start = body.search(new RegExp('(?:^|\\n)'+(number+1)+'\\.\\n'));
  if (start < 0) return '';
  const rest = body.slice(start).replace(/^\n?\d+\.\n/,'');
  const end = rest.search(number===24?/\nDứt phần giải thích duyên/:new RegExp('\\n'+(number+2)+'\\.\\n'));
  return (end < 0 ? '' : rest.slice(0,end)).replace(/\n(?!- )/g,' ').trim();
}
/** Bản Bộ Vị Trí, quyển thứ nhất và thứ hai, có sẵn lớp chữ trong thư viện. */
function printedPatthana() {
  const book = library.books.find(b=>/bộ vị trí.*quyển thứ nhất/.test(b.match) && b.files.some(f=>library.texts.has(f.id)));
  return {book, file:book?.files.find(f=>library.texts.has(f.id))};
}
async function fillConditionPassage(lesson) {
  const target = document.querySelector('#pt-tinh-su');
  if (!target) return;
  const {book,file} = printedPatthana();
  if (library.status !== 'ready') { target.innerHTML = libraryNotice(); return; }
  if (!book) { target.innerHTML = '<p class="meta">Chưa có bản <em>Bộ Vị Trí</em> này trong thư viện.</p>'; return; }
  target.innerHTML = '<p class="meta" role="status">Đang mở sách…</p>';
  try {
    const passage = conditionPassage(await libraryText(file.id),lesson.number);
    if (!target.isConnected) return;
    if (!passage) throw new Error('Không tìm thấy đoạn');
    const page = ptPrinted.names[lesson.id][1];
    target.innerHTML = '<blockquote class="pt-translation study-text">'+esc(passage)+'</blockquote><p class="pt-source-note">'+esc(book.title)+', tr. '+page+
      '. Chữ bóc từ tệp PDF, hãy đối chiếu trang sách trước khi trích dẫn.</p><div class="buttons"><a class="btn secondary" data-open-page="'+page+'" data-file="'+esc(file.id)+'" href="'+esc(bookHref(book))+'/doc/'+file.at+'">Mở trang '+page+'</a>'+
      '<button type="button" class="btn secondary" data-action="library-quote" data-value="'+esc(lesson.id)+'">Lưu trích dẫn</button></div>';
  } catch { if (target.isConnected) target.innerHTML = '<p class="meta">Chưa mở được đoạn này trong sách.</p>'; }
}
async function quoteCondition(id) {
  const lesson = ptLessons.find(l=>l.id===id);
  const {book,file} = printedPatthana();
  if (!lesson || !book) return;
  const text = conditionPassage(await libraryText(file.id),lesson.number);
  studyQuoteForm({text:text.slice(0,5000),sourceTitle:(book.title+' · '+bookLine(book)).slice(0,240),location:'tr. '+ptPrinted.names[id][1],url:new URL(bookHref(book),location.href).href});
}
document.addEventListener('click',event=>{
  const link = event.target.closest('[data-open-page]');
  // Trình đọc của Thư viện mở lại đúng trang ghi ở khóa này.
  if (link) try { localStorage.setItem('pochacco-library:last-page:'+link.dataset.file,link.dataset.openPage); } catch {}
});
