'use strict';

/* Đồng bộ Học Phật giữa các máy qua kho dữ liệu riêng của thư viện (study/hoc-phat.json), dùng phiên đăng nhập Thư viện.
   Chỉ chạy khi người dùng bật. Mỗi lần: đọc bản trên kho, so với bản đồng bộ lần trước, gộp, rồi ghi lại nếu có thay đổi. */

const syncKey = 'pochacco-library:hoc-phat:sync';
const syncPath = 'study/hoc-phat.json';
const syncState = {running:false, again:false, error:'', timer:0, base:undefined};

function syncMeta() {
  try { return JSON.parse(localStorage.getItem(syncKey)) || {}; } catch { return {}; }
}
function saveSyncMeta(meta) {
  syncState.base = meta.base;
  try { localStorage.setItem(syncKey,JSON.stringify(meta)); }
  // Máy gần đầy bộ nhớ: bỏ bản so sánh, lần sau gộp theo kiểu giữ cả hai bên.
  catch { try { localStorage.setItem(syncKey,JSON.stringify({...meta,base:undefined})); } catch {} }
}
function syncSession() {
  for (const store of ['sessionStorage','localStorage']) {
    try {
      const session = JSON.parse(window[store].getItem('pochacco-library:session'));
      if (session?.token && session.owner && session.repo) return session;
    } catch {}
  }
  return null;
}
const syncReady = () => syncMeta().on && syncSession();

const b64encode = text => {
  const bytes = new TextEncoder().encode(text);
  let out = '';
  for (let i=0;i<bytes.length;i+=0x8000) out += String.fromCharCode(...bytes.subarray(i,i+0x8000));
  return btoa(out);
};
async function syncApi(session, path, options = {}) {
  const response = await fetch('https://api.github.com/repos/'+session.owner+'/'+session.repo+'/'+path,{
    ...options, cache:'no-store', credentials:'omit', referrerPolicy:'no-referrer',
    headers:{Authorization:'Bearer '+session.token, Accept:options.raw?'application/vnd.github.raw+json':'application/vnd.github+json', 'X-GitHub-Api-Version':'2022-11-28'},
  });
  if (response.status === 401) throw new Error('Phiên đăng nhập Thư viện đã hết hạn. Hãy đăng nhập lại.');
  return response;
}
async function syncRead(session) {
  const branch = session.branch || 'main';
  const response = await syncApi(session,'contents/study?ref='+encodeURIComponent(branch));
  if (response.status === 404) return {};
  if (!response.ok) throw new Error('Không đọc được kho dữ liệu (HTTP '+response.status+').');
  const file = (await response.json()).find(item=>item.path === syncPath);
  if (!file) return {};
  const blob = await syncApi(session,'git/blobs/'+file.sha,{raw:true});
  if (!blob.ok) throw new Error('Không đọc được bản đồng bộ (HTTP '+blob.status+').');
  return {sha:file.sha, data:parseStudyBackup(await blob.text())};
}

function applySynced(data) {
  const {conditions, ...rest} = data;
  const previous = state;
  state = {...state,...rest};
  try {
    localStorage.setItem(studyStorageKey,JSON.stringify(state));
    localStorage.setItem(ptProgressKey,JSON.stringify(conditions));
  } catch {
    state = previous;
    throw new Error('Trình duyệt không đủ chỗ để lưu dữ liệu đồng bộ.');
  }
  studyUndo = null;
  const active = document.activeElement;
  if (active?.id === 'study-draft') {
    const project = activeProject();
    if (project && active.value !== project.draft) {
      const at = active.selectionStart;
      active.value = project.draft;
      active.setSelectionRange(at,at);
    }
    return;
  }
  // Đang gõ, đang mở hộp thoại, đang ôn hay đang đọc kinh thì không vẽ lại trang; lần chuyển trang kế tiếp sẽ thấy dữ liệu mới.
  if (dialog.open || active?.matches('input,textarea,select') || route().mode || route().tab === 'van-ban') return;
  const scroll = window.scrollY;
  render();
  window.scrollTo(0,scroll);
}

async function syncOnce(session) {
  for (let turn=0;turn<4;turn++) {
    const remote = await syncRead(session);
    // Chụp dữ liệu máy này sau khi đọc xong kho, để không bỏ sót điều vừa gõ.
    const mine = parseStudyBackup(makeStudyBackup());
    const base = syncState.base ?? syncMeta().base;
    const merged = remote.data ? mergeStudyData(base,mine,remote.data) : mine;
    const text = JSON.stringify({app:'pochacco-hoc-phat',version:1,exportedAt:studyTime(),data:merged},null,1);
    parseStudyBackup(text);
    if (!syncEqual(merged,mine)) applySynced(merged);
    if (!remote.data || !syncEqual(merged,remote.data)) {
      const response = await syncApi(session,'contents/'+syncPath,{method:'PUT',body:JSON.stringify({
        message:'Học Phật: đồng bộ', branch:session.branch || 'main', content:b64encode(text), ...(remote.sha?{sha:remote.sha}:{}),
      })});
      // Máy khác vừa ghi trước: đọc lại rồi gộp lần nữa.
      if (response.status === 409 || response.status === 422) {
        await new Promise(done=>setTimeout(done,500*(turn+1)));
        continue;
      }
      if (response.status === 403 || response.status === 404) throw new Error('Tài khoản không có quyền ghi vào kho dữ liệu.');
      if (!response.ok) throw new Error('Không ghi được bản đồng bộ (HTTP '+response.status+').');
    }
    saveSyncMeta({...syncMeta(),on:true,base:merged,at:studyTime(),pending:false});
    return;
  }
  throw new Error('Máy khác đang ghi liên tục. Sẽ thử lại sau.');
}
async function syncNow(manual = false) {
  clearTimeout(syncState.timer);
  const session = syncReady();
  if (!session) { if (manual) syncRefresh(); return; }
  if (syncState.running) { syncState.again = true; return; }
  syncState.running = true;
  syncRefresh();
  try {
    await syncOnce(session);
    syncState.error = '';
    if (manual) notify('Đã đồng bộ.');
  } catch (error) {
    syncState.error = error instanceof TypeError ? 'Không có kết nối mạng.' : error instanceof SyntaxError ? 'Bản đồng bộ trên kho không đọc được, nên chưa ghi đè.' : error.message;
  }
  syncState.running = false;
  syncRefresh();
  if (syncState.again) { syncState.again = false; syncSoon(); }
}
function syncSoon() {
  const meta = syncMeta();
  if (!meta.on) return;
  if (!meta.pending) saveSyncMeta({...meta,base:syncState.base ?? meta.base,pending:true});
  clearTimeout(syncState.timer);
  syncState.timer = setTimeout(()=>syncNow(),20000);
}
function syncStart() {
  syncNow();
  document.addEventListener('visibilitychange',()=>{
    const meta = syncMeta();
    if (!meta.on) return;
    if (document.hidden ? meta.pending : Date.now()-Date.parse(meta.at || 0) > 300000) syncNow();
  });
}

function syncStatus() {
  if (!syncSession()) return '<p>Đồng bộ dùng tài khoản Thư viện. Hãy <a class="text-button" href="../">đăng nhập Thư viện</a> rồi quay lại đây.</p>';
  const meta = syncMeta();
  if (!meta.on) return '<p class="meta">Bật lên để mọi máy đăng nhập cùng tài khoản đều thấy bài đọc, ghi chú, đề tài, lịch ôn và nhật ký thực hành. Dữ liệu nằm trong kho riêng của thư viện.</p>'+
    '<div>'+studyButton('Bật đồng bộ','sync-on',null,'primary')+'</div>';
  const at = meta.at && new Date(meta.at).toLocaleString('vi-VN',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit'});
  return '<p>'+(syncState.running?'Đang đồng bộ…':syncState.error?'<strong>Chưa đồng bộ được.</strong> '+esc(syncState.error):at?'Đã đồng bộ lúc '+at+(meta.pending?', có thay đổi mới đang chờ gửi.':'.'):'Đang chờ đồng bộ.')+'</p>'+
    '<div class="buttons">'+studyButton('Đồng bộ ngay','sync-now')+studyButton('Tắt trên máy này','sync-off')+'</div>';
}
const syncPanel = () => '<section class="stack"><h3>Đồng bộ giữa các máy</h3><div id="sync-status" class="stack" aria-live="polite">'+syncStatus()+'</div></section>';
function syncRefresh() {
  const target = document.querySelector('#sync-status');
  if (target) target.innerHTML = syncStatus();
}
function syncEnable() {
  saveSyncMeta({...syncMeta(),on:true});
  syncNow(true);
}
function syncDisable() {
  clearTimeout(syncState.timer);
  saveSyncMeta({...syncMeta(),on:false});
  syncState.error = '';
  syncRefresh();
  notify('Đã tắt đồng bộ trên máy này. Dữ liệu vẫn còn ở cả hai nơi.');
}
