// Đọc nguồn tóm tắt của Thanh Tịnh Đạo (vism.txt) và Đại Phật Sử (dps.txt).
import { readFileSync } from 'node:fs'
const rows = name => readFileSync(new URL('./tom-tat/' + name, import.meta.url), 'utf8').split('\n').filter(line => line.trim())
const cut = (line, count) => {
  const parts = []
  for (let i = 0; i < count; i++) { const bar = line.indexOf('|'); parts.push(line.slice(0, bar)); line = line.slice(bar + 1) }
  return [...parts, line]
}
function read(name, prefix, make) {
  const list = []
  let group, groupName, index = 0
  for (const line of rows(name)) {
    if (line.startsWith('= ')) { [group, groupName] = cut(line.slice(2), 1); index = 0; continue }
    const item = make(line, group, ++index)
    list.push({ id: prefix + item.number, group: prefix + group, groupName, ...item })
  }
  return list
}
/** Mục của Thanh Tịnh Đạo: tựa Pāli | tên Việt | tóm tắt ## sơ đồ. */
export const vism = read('vism.txt', 'vism', (line, group, index) => {
  const [pali, title, note] = cut(line, 2)
  return { number: group + '.' + index, pali, title, note }
})
/** Mục của Đại Phật Sử: số | tên Việt | tên Pāli | tập:trang | tóm tắt ## sơ đồ. */
export const dps = read('dps.txt', 'dps', line => {
  const [number, title, pali, place, note] = cut(line, 4)
  if (!/^(1A|1B|2|3|4|5|6A):\d+$/.test(place)) throw new Error('Sai tập, trang: ' + line.slice(0, 60))
  return { number, title, pali, place, note }
})
