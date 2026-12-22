// Dựng mục lục Thanh Tịnh Đạo và Đại Phật Sử, kèm chánh văn Pāli của Thanh Tịnh Đạo.
// node tools/hoc-phat/dung-bo-moi.mjs <thư mục chứa romn/e0101n.mul.xml và e0102n.mul.xml của github.com/vipassanatech/tipitaka-xml>
// Không có thư mục Pāli thì chỉ dựng lại mục lục, giữ nguyên chánh văn đang có.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync, gzipSync } from 'node:zlib'
import { dps, vism } from './nguon-moi.mjs'

const site = new URL('../../public/hoc-phat/', import.meta.url)
const save = (path, data) => writeFileSync(new URL(path, site), gzipSync(JSON.stringify(data), { level: 9 }))

const textFile = new URL('van-ban/thanh-tinh-dao.json.gz', site)
let pali
if (process.argv[2]) {
  pali = {}
  const blocks = []
  let number = ''
  for (const file of ['e0101n.mul.xml', 'e0102n.mul.xml']) {
    const raw = readFileSync(`${process.argv[2]}/${file}`)
    const xml = raw[0] === 0xff || raw[0] === 0xfe ? new TextDecoder(raw[0] === 0xff ? 'utf-16le' : 'utf-16be').decode(raw) : raw.toString('utf8')
    for (const m of xml.matchAll(/<p rend="(\w+)"[^>]*>([\s\S]*?)<\/p>|<head rend="(\w+)">([\s\S]*?)<\/head>/g)) {
      const kind = m[1] ?? m[3]
      let body = m[2] ?? m[4]
      const own = body.match(/<hi rend="paranum">(\d+(?:-\d+)?)<\/hi>/)
      if (own) number = own[1]
      body = body.replace(/<note>[\s\S]*?<\/note>/g, '').replace(/<hi rend="paranum">[\s\S]*?<\/hi>\s*<hi rend="dot">\.<\/hi>/, '').replace(/<[^>]+>/g, '').replace(/‘‘/g, '“').replace(/’’/g, '”').replace(/\s+/g, ' ').trim()
      if (body) blocks.push({ kind, body, number: own ? number : '' })
    }
  }
  const bare = text => text.replace(/^\d+\. /, '')
  let at = 0, tail = null
  const starts = vism.map(item => {
    while (at < blocks.length && !(/^(chapter|title|subhead|subsubhead)$/.test(blocks[at].kind) && bare(blocks[at].body) === bare(item.pali))) at++
    if (at === blocks.length) throw new Error('Không thấy tiểu mục ' + item.pali)
    let start = at++
    // Tựa chương đứng ngay trước tiểu mục đầu tiên thì theo tiểu mục ấy.
    while (start > 0 && /^(chapter|title|book|nikaya|subhead)$/.test(blocks[start - 1].kind)) start--
    return start
  })
  starts.forEach((start, i) => {
    tail = blocks.slice(start, starts[i + 1] ?? blocks.length)
    pali[vism[i].id] = tail.map(({ kind, body, number }) => [number ? '§' + number : '', body, /^(chapter|title|book|nikaya|subhead|subsubhead)$/.test(kind) ? 'h4' : kind.startsWith('gatha') ? 'blockquote' : 'p'])
  })
  writeFileSync(textFile, gzipSync(JSON.stringify(pali), { level: 9 }))
} else if (existsSync(textFile)) pali = JSON.parse(gunzipSync(readFileSync(textFile)).toString('utf8'))

const edition = [['pli', 'vri', 'Vipassana Research Institute · Chaṭṭha Saṅgāyana', true]]
const catalog = (list, editions, code) => ({
  groups: Object.fromEntries(list.map(item => [item.group, item.groupName])),
  sections: {},
  entries: list.map(item => [item.id, code + ' ' + item.number, item.pali.replace(/^\d+\. /, ''), item.title, '', item.group, '', editions, ...(item.place ? [item.place] : [])]),
})
for (const { id } of vism) if (!pali?.[id]?.length) throw new Error('Thiếu chánh văn ' + id)
save('canon/thanh-tinh-dao.json.gz', catalog(vism, edition, 'Vism'))
save('canon/dai-phat-su.json.gz', catalog(dps, [], 'ĐPS'))
console.log('Thanh Tịnh Đạo', vism.length, 'mục; Đại Phật Sử', dps.length, 'mục')
