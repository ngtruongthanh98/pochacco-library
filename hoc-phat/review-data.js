'use strict';

/* Ôn tập ngắt quãng, câu hỏi về 24 duyên và phép gộp dữ liệu giữa các máy. Chỉ gồm hàm thuần, kiểm thử ở src/tests/hocPhat.test.ts. */

// Số ngày tới lần ôn kế tiếp ở mỗi bậc nhớ.
const reviewSteps = [0,1,3,7,16,35,90];
const reviewDay = (date = new Date()) =>
  [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
function reviewDayAfter(day, count) {
  const [y,m,d] = day.split('-').map(Number);
  return reviewDay(new Date(y,m-1,d+count));
}
const conditionCardId = id => 'd-'+id;

/** Quên: về bậc đầu, hỏi lại ngay hôm nay. Khó: giữ bậc. Nhớ: lên một bậc. */
function reviewGrade(card, grade, now = new Date()) {
  const step = card?.step ?? 0;
  const next = grade === 'again' ? 0 : grade === 'hard' ? Math.max(1,step) : Math.min(reviewSteps.length-1,step+1);
  const today = reviewDay(now);
  return {step:next, due:reviewDayAfter(today,reviewSteps[next]), last:today, updated:now.toISOString()};
}

/** Thẻ của một bộ từ: 24 duyên đã học hoặc đã thêm, và thuật ngữ tự nhập. */
function reviewDeck(lessons, words, schedule) {
  return [
    ...lessons.filter(l=>Object.hasOwn(schedule,conditionCardId(l.id))).map(l=>({
      id:conditionCardId(l.id), front:l.pali, back:l.vi, other:l.other, extra:l.en, note:l.explain, lesson:l.id,
    })),
    ...words.map(w=>({id:w.id, front:w.term, back:w.meaning, extra:w.english, note:w.note, source:w.source, url:w.url, word:true})),
  ];
}
const reviewDue = (deck, schedule, today = reviewDay()) =>
  deck.filter(card=>!schedule[card.id] || schedule[card.id].due <= today)
    .sort((a,b)=>(schedule[a.id]?.due || '').localeCompare(schedule[b.id]?.due || ''));

// Các duyên cùng phạm vi, chỉ khác cách diễn đạt: không đặt chung trong một câu hỏi về cách trợ duyên.
const conditionTwins = [['anantara','samanantara','natthi','vigata'],['atthi','avigata']];
const sameScope = (a, b) => conditionTwins.some(group=>group.includes(a) && group.includes(b));

function shuffled(items, random) {
  const list = [...items];
  for (let i=list.length-1;i>0;i--) {
    const j = Math.floor(random()*(i+1));
    [list[i],list[j]] = [list[j],list[i]];
  }
  return list;
}
const quizKinds = {
  meaning:{ask:l=>l.pali, prompt:'Thuật ngữ Pāḷi này là duyên nào?', answer:l=>l.vi, lang:'pi'},
  pali:{ask:l=>l.vi, prompt:'Tên Pāḷi của duyên này là gì?', answer:l=>l.pali},
  mechanism:{ask:l=>l.mechanism, prompt:'Cách trợ duyên này thuộc về duyên nào?', answer:l=>l.vi},
};
function makeConditionQuiz(lessons, count = 10, random = Math.random) {
  const kinds = Object.keys(quizKinds);
  return shuffled(lessons,random).slice(0,count).map((lesson,index)=>{
    const kind = kinds[index%kinds.length];
    const {ask,prompt,answer,lang} = quizKinds[kind];
    const others = lessons.filter(l=>l.id!==lesson.id && (kind!=='mechanism' || !sameScope(l.id,lesson.id)));
    // Ưu tiên phương án nhiễu cùng nhóm vì dễ nhầm hơn.
    const wrong = [...shuffled(others.filter(l=>l.group===lesson.group),random),...shuffled(others.filter(l=>l.group!==lesson.group),random)].slice(0,3);
    return {lesson:lesson.id, kind, prompt, lang, question:ask(lesson), answer:answer(lesson),
      options:shuffled([lesson,...wrong],random).map(answer)};
  });
}

// ---------- Gộp dữ liệu giữa các máy ----------

const syncEqual = (a, b) => {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = new Set([...Object.keys(a),...Object.keys(b)]);
  for (const key of keys) if (!syncEqual(a[key],b[key])) return false;
  return true;
};
const newer = (a, b) => (b?.updated || '') > (a?.updated || '') ? b : a;

/** So hai bên với bản đồng bộ lần trước: bên nào đổi thì lấy bên đó; xóa ở một máy chỉ có hiệu lực khi máy kia không sửa. */
function mergeSide(base, mine, theirs, conflict) {
  if (syncEqual(mine,theirs)) return mine;
  if (syncEqual(mine,base)) return theirs;
  if (syncEqual(theirs,base)) return mine;
  if (mine === undefined) return theirs;
  if (theirs === undefined) return mine;
  return conflict(base,mine,theirs);
}
function mergeRecords(base = [], mine = [], theirs = [], conflict = (_,a,b)=>newer(a,b)) {
  const index = list => new Map(list.map(item=>[item.id,item]));
  const [b,m,t] = [index(base),index(mine),index(theirs)];
  // Giữ thứ tự của máy này (dàn ý có thứ tự); bên kia đổi thứ tự mà máy này không đổi thì theo bên kia.
  const ids = list => list.map(item=>item.id);
  const lead = syncEqual(ids(mine),ids(base)) ? theirs : mine;
  const order = [...new Set([...ids(lead),...ids(mine),...ids(theirs)])];
  return order.map(id=>mergeSide(b.get(id),m.get(id),t.get(id),conflict)).filter(item=>item!==undefined);
}
function mergeMaps(base = {}, mine = {}, theirs = {}, conflict = (_,a,b)=>newer(a,b)) {
  const out = {};
  for (const key of new Set([...Object.keys(mine),...Object.keys(theirs)])) {
    const own = map => Object.hasOwn(map,key) ? map[key] : undefined;
    const value = mergeSide(own(base),own(mine),own(theirs),conflict);
    if (value !== undefined) out[key] = value;
  }
  return out;
}
function mergeLists(base = [], mine = [], theirs = []) {
  const map = list => Object.fromEntries(list.map(value=>[value,true]));
  return Object.keys(mergeMaps(map(base),map(mine),map(theirs),()=>true));
}
function mergeProject(base, mine, theirs) {
  const last = newer(mine,theirs);
  const draft = mergeSide(base?.draft,mine.draft,theirs.draft,()=>{
    const other = last === mine ? theirs.draft : mine.draft;
    // Hai máy cùng viết: giữ cả hai để không mất chữ nào.
    return !other.trim() || last.draft.includes(other) ? last.draft : last.draft+'\n\n--- Đoạn viết trên máy khác, cần gộp tay ---\n'+other;
  });
  return {...last, draft,
    ...Object.fromEntries(['outline','sources','citations'].map(key=>[key,mergeRecords(base?.[key],mine[key],theirs[key])]))};
}
const syncRecords = ['readings','notes','videos','researchSources','researchJournal','words'];
const syncMaps = ['progress','schedule','suttas'];
const syncLists = ['terms','hiddenSampleReadings','conditions'];
function mergeStudyData(base, mine, theirs) {
  const from = base || {};
  const out = {};
  for (const key of syncRecords) out[key] = mergeRecords(from[key],mine[key],theirs[key]);
  for (const key of syncMaps) out[key] = mergeMaps(from[key],mine[key],theirs[key]);
  for (const key of syncLists) out[key] = mergeLists(from[key],mine[key],theirs[key]);
  out.projects = mergeRecords(from.projects,mine.projects,theirs.projects,mergeProject);
  // Bài đọc bị xóa ở một máy nhưng máy kia vừa thêm ghi chú cho nó: giữ lại bài để ghi chú không mồ côi.
  const all = [...mine.readings,...theirs.readings,...(from.readings || [])];
  for (const note of out.notes) {
    const reading = all.find(r=>r.id===note.course);
    if (reading && !out.readings.some(r=>r.id===reading.id)) out.readings.push(reading);
  }
  out.lastReading = mergeSide(from.lastReading,mine.lastReading,theirs.lastReading,(_,a)=>a);
  out.lastSutta = mergeSide(from.lastSutta,mine.lastSutta,theirs.lastSutta,(_,a,b)=>newer(a,b)) ?? null;
  const gone = new Set(all.map(r=>r.id).filter(id=>!out.readings.some(r=>r.id===id)));
  for (const id of gone) delete out.progress[id];
  if (gone.has(out.lastReading)) out.lastReading = 'tam-tang';
  return out;
}
