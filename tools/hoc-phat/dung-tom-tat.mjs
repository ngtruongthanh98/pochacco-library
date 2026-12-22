// Dựng tệp tóm tắt và sơ đồ cho trang Học Phật: node tools/hoc-phat/dung-tom-tat.mjs
// Nguồn: các tệp tom-tat/*.txt (soạn tay), mau.mjs (khuôn) và lời giới thiệu CC0 của SuttaCentral.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { gunzipSync, gzipSync } from 'node:zlib'
import { dps, vism } from './nguon-moi.mjs'
import { appendix, chronicle, controversy, niddesa, patthana, rule, yamaka } from './mau.mjs'

const here = new URL('./tom-tat/', import.meta.url)
const canon = new URL('../../public/hoc-phat/canon/', import.meta.url)
const out = new URL('../../public/hoc-phat/tom-tat/', import.meta.url)
const text = name => readFileSync(new URL(name, here), 'utf8')
const unzip = url => JSON.parse(gunzipSync(readFileSync(url)).toString('utf8'))

function blocks(name) {
  const list = new Map()
  let item
  for (const line of text(name).split('\n')) {
    if (!line.trim()) continue
    if (line[0] === '#') {
      const id = line.slice(1).trim()
      if (list.has(id)) throw new Error('Trùng mã ' + id)
      list.set(id, item = ['', [], []])
    } else if (line.startsWith('T ')) item[0] = line.slice(2)
    else if (line.startsWith('D ')) item[1].push(line.slice(2))
    else if (line.startsWith('K ')) item[2] = line.slice(2).split('; ').map(pair => pair.split('=').map(s => s.trim()))
    else throw new Error(`${name}: dòng lạ ${line}`)
  }
  return list
}
const lines = name => new Map(text(name).trim().split('\n').map(line => { const i = line.indexOf('|'); return [line.slice(0, i), line.slice(i + 1)] }))

const own = new Map(['dn.txt', 'mn1.txt', 'mn2.txt', 'mn3.txt', 'luat2.txt', 'luan.txt', 'sn_an.txt'].flatMap(name => [...blocks(name)]))
const short = lines('tieubo.txt')
for (const [id, value] of short) own.set(id, [value, [], []])
for (const [id, extra] of blocks('so-do-them.txt')) {
  if (!short.has(id)) throw new Error('Sơ đồ thêm cho mã lạ ' + id)
  own.set(id, [short.get(id), extra[1], extra[2]])
}
for (const [id, value] of lines('gioi.txt')) { const key = 'pli-tv-' + id.replace('-', '-vb-'); own.set(key, rule(key, value)) }
for (const [id, value] of lines('kv.txt')) own.set('kv' + id, controversy(value))

// Mỗi bài một dòng "<số>|<tóm tắt> ## <sơ đồ, @khuôn hoặc K thuật ngữ>"; khuôn dùng chung ở khuon-sn.txt và khuon-moi.txt.
const shared = new Map([...blocks('khuon-sn.txt'), ...blocks('khuon-moi.txt'), ...blocks('khuon-an.txt'), ...blocks('khuon-kn.txt')]), sharedUsed = new Set()
function compact(id, line) {
  if (own.has(id)) throw new Error('Trùng mã ' + id)
  // "@phat" và "@totthang <về việc gì>" đứng ngay trong câu, trước sơ đồ riêng.
  line = line.replace(/ @totthang (.+?)(?= ## |$)/, ' Được Đức Phật khen đứng đầu về $1. ## @totthang').replace(/ @phat$/, ' ## @phat')
  const [summary, ...parts] = line.split(' ## ')
  const diagrams = [], terms = new Map()
  for (const part of parts) {
    if (part.startsWith('K ')) { for (const pair of part.slice(2).split('; ').map(p => p.split('=').map(s => s.trim()))) terms.set(pair[0], pair); continue }
    if (part[0] !== '@') { if (/^>[^|]*\|.*\|/.test(part)) throw new Error(`${id}: dòng chảy thừa dấu |`); diagrams.push(/^(:|vs) /.test(part) ? part.split(' | ').map((p, i) => i && !p.includes(' = ') ? p.replaceAll('; ', ', ') : p).join(' | ') : part); continue }
    for (const word of part.trim().split(/\s+/)) {
      const item = shared.get(word.slice(1))
      if (word[0] !== '@' || !item) throw new Error(`${id}: khuôn lạ ${word}`)
      sharedUsed.add(word.slice(1))
      diagrams.push(...item[1])
      for (const pair of item[2]) if (!terms.has(pair[0])) terms.set(pair[0], pair)
    }
  }
  if (summary.includes('@')) throw new Error(`${id}: còn sót khuôn trong câu`)
  own.set(id, [summary.trim(), diagrams, [...terms.values()]])
}
for (const [prefix, files] of [['sn', ['sn-1.txt', 'sn-2.txt', 'sn-3.txt', 'sn-4.txt', 'sn-5.txt']], ['an', readdirSync(here).filter(f => /^an-\d/.test(f))], ['', readdirSync(here).filter(f => /^kn-/.test(f))]])
  for (const name of files) for (const line of text(name).trim().split('\n')) { const bar = line.indexOf('|'); compact(prefix + line.slice(0, bar), line.slice(bar + 1)) }
for (const item of [...vism, ...dps]) compact(item.id, item.note)
for (const key of shared.keys()) if (!sharedUsed.has(key)) throw new Error('Khuôn không dùng: ' + key)
const groups = blocks('nhom.txt')
const english = unzip(new URL('gioi-thieu-en.json.gz', here))

// Kiểm tra bằng đúng hàm đọc sơ đồ của trang.
const parseDiagram = new Function(readFileSync(new URL('../../public/hoc-phat/summary-ui.js', import.meta.url), 'utf8') + ';return parseDiagram')()
function check(id, [summary, diagrams, terms]) {
  const bad = reason => { throw new Error(`${id}: ${reason}`) }
  if (summary.length < 9) bad('tóm tắt trống')
  for (const line of diagrams) {
    const d = parseDiagram(line)
    if (!d) bad('sơ đồ không đọc được: ' + line)
    if ((d.steps ?? d.branches.flatMap(b => b.items.length ? b.items : [b.name])).length < 2) bad('sơ đồ quá ít phần: ' + line)
    if (d.branches?.some(b => !b.name || b.name.includes(';'))) bad('nhánh sai: ' + line)
  }
  if (terms.some(t => t.length !== 2 || !t[0] || !t[1])) bad('thuật ngữ sai')
}
for (const [id, item] of groups) check(id, item)

const curly = (key, value) => typeof value === 'string' && value.includes('"') ? value.replace(/"([^"]*)"/g, '“$1”') : value

const whole = { 'tuong-ung-bo': 'sn', 'tang-chi-bo': 'an', 'tieu-bo': 'kn', 'thanh-tinh-dao': 'vism', 'dai-phat-su': 'dps' }
const used = new Set()
let total = 0, ownTotal = 0
for (const file of readdirSync(canon).sort()) {
  const section = file.replace('.json.gz', ''), data = unzip(new URL(file, canon))
  const result = { own: {}, group: {}, en: {} }
  if (whole[section]) result.whole = groups.get(whole[section])
  for (const entry of data.entries) {
    const id = entry[0]
    let item = own.get(id)
    if (item) used.add(id)
    else if (section === 'vi-tri') item = patthana(entry)
    else if (section === 'song-doi') item = yamaka(entry)
    else if (section === 'tap-yeu') item = appendix(id)
    else if (/^bv\d/.test(id)) item = chronicle(entry)
    else if (/^[mc]nd\d/.test(id)) item = niddesa(id, short)
    else if (/^pp1\.\d+$/.test(id)) {
      // Mẫu đề của Bộ Nhân Chế Định: cùng nội dung với phần giải thích tương ứng.
      const twin = own.get(id.replace('pp1', 'pp2'))
      item = ['Mẫu đề, chỉ nêu tên. Phần giải thích: ' + twin[0], twin[1], twin[2]]
    }
    if (!item && ['tuong-ung-bo', 'tang-chi-bo', 'tieu-bo', 'thanh-tinh-dao', 'dai-phat-su'].includes(section)) throw new Error('Còn thiếu tóm tắt ' + id)
    if (item) { check(id, item); result.own[id] = item; ownTotal++ }
    if (groups.has(entry[5])) result.group[entry[5]] ??= groups.get(entry[5])
    if (!item && !result.group[entry[5]]) throw new Error('Chưa có tóm tắt cho ' + id)
    if (english[id] && !(section === 'vi-tri')) result.en[id] = english[id]
    total++
  }
  writeFileSync(new URL(file, out), gzipSync(JSON.stringify(result, curly), { level: 9 }))
  console.log(section.padEnd(16), String(Object.keys(result.own).length).padStart(4) + '/' + data.entries.length)
}
const unused = [...own.keys()].filter(id => !used.has(id))
if (unused.length) throw new Error('Mã không có trong mục lục: ' + unused.join(', '))
console.log(`Tóm tắt riêng ${ownTotal}/${total}, còn lại dùng tóm tắt nhóm.`)
