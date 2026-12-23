import { GEO_VN, VN_REGIONS, VN_UNITS } from './geoVietnam'
import { GEO_WORLD, TG_REGIONS } from './geoWorld'
import type { Knowledge } from './types'
import { VN_BOX, VN_POINTS, VN_SHAPES } from './vietnamShapes'
import { TG_BOX, TG_LINES, TG_POINTS, TG_SHAPES, TG_SPHERE } from './worldShapes'

export type Box = [number, number, number, number]
export type MapLayer = {
  id: string
  name: string
  hint: string
  /** Màu của một vùng: [tông, phần trăm] */
  fill: (id: string, books: number) => [number, number]
  /** Số hiện dưới tên vùng */
  value?: (id: string, books: number) => string
  /** Điểm bấm được */
  points?: string[]
  lines?: boolean
  legend?: { tone: number; name: string; text: string }[]
}
export type MapDef = {
  page: Knowledge
  label: string
  views: { id: string; name: string; box: Box }[]
  shapes: Record<string, { d: string; x: number; y: number }>
  names: Record<string, string>
  points: Record<string, [number, number]>
  /** Điểm trỏ tới mục khác mã, hoặc có tên riêng */
  pointItem?: Record<string, { name: string; item: string }>
  /** Vùng luôn ghi tên, kể cả khi xem toàn bản đồ */
  always: string[]
  /** Nhãn cố định, luôn hiện: [chữ, x, y, mục] */
  notes: { text: string; full?: string; x: number; y: number; item?: string; sea?: boolean }[]
  dots?: [number, number][]
  sphere?: string
  lines?: typeof TG_LINES
  /** Khung nhỏ cả bản đồ ở góc khi đang phóng to */
  inset?: boolean
  layers: MapLayer[]
  detail?: (id: string) => string[]
  credit: { text: string; name: string; url: string; tail: string }
}

const num = (n: number) => n.toLocaleString('vi-VN')
const steps = (v: number, s: number[]) => (v <= 0 ? 0 : 14 + s.filter((x) => v >= x).length * 16)
const density = (id: string) => Math.round(VN_UNITS[id].pop / VN_UNITS[id].area)
const ISLES = ['vn-hoang-sa', 'vn-truong-sa']
const isle = (id: string) => ISLES.includes(id)

export const VN_MAP: MapDef = {
  page: GEO_VN,
  label: 'Bản đồ Việt Nam, gồm quần đảo Hoàng Sa và quần đảo Trường Sa',
  views: [
    { id: 'all', name: 'Cả nước', box: VN_BOX },
    { id: 'bac', name: 'Miền Bắc', box: [0, 0, 890, 540] },
    { id: 'dbsh', name: 'Đồng bằng sông Hồng', box: [330, 215, 470, 220] },
    { id: 'trung', name: 'Miền Trung', box: [230, 380, 760, 1040] },
    { id: 'nam', name: 'Miền Nam', box: [180, 1190, 920, 490] },
  ],
  shapes: VN_SHAPES,
  names: { ...Object.fromEntries(Object.entries(VN_UNITS).map(([k, u]) => [k, u.name])), 'vn-hoang-sa': 'Quần đảo Hoàng Sa', 'vn-truong-sa': 'Quần đảo Trường Sa' },
  points: VN_POINTS,
  pointItem: {
    'ds-trang-an': { name: 'Quần thể danh thắng Tràng An (2014)', item: 'vn-ninh-binh' },
    'ds-thang-long': { name: 'Hoàng thành Thăng Long (2010)', item: 'vn-ha-noi' },
    'ds-nha-ho': { name: 'Thành nhà Hồ (2011)', item: 'vn-thanh-hoa' },
    'ds-hue': { name: 'Quần thể di tích Cố đô Huế (1993)', item: 'vn-hue' },
    'ds-hoi-an': { name: 'Phố cổ Hội An (1999)', item: 'vn-da-nang' },
    'ds-my-son': { name: 'Thánh địa Mỹ Sơn (1999)', item: 'vn-da-nang' },
    'ds-yen-tu': { name: 'Yên Tử – Vĩnh Nghiêm – Côn Sơn, Kiếp Bạc (2025)', item: 'vn-quang-ninh' },
  },
  always: ISLES,
  notes: [
    { text: 'Biển Đông', x: 1120, y: 1300, item: 'vn-bien-dong', sea: true },
    { text: '(Đà Nẵng, Việt Nam)', x: 1188, y: 1014 },
    { text: '(Khánh Hòa, Việt Nam)', x: 1245, y: 1866 },
  ],
  inset: true,
  layers: [
    { id: 'tinh', name: 'Tỉnh, thành', hint: 'Bấm một tỉnh, thành hoặc một quần đảo để xem. Chọn miền để phóng to và thấy tên từng nơi.', fill: (id) => (isle(id) ? [1, 80] : [VN_REGIONS.find((r) => r.id === VN_UNITS[id].region)!.tone, VN_UNITS[id].region === 'cuu-long' ? 44 : 28]), legend: VN_REGIONS.map((r) => ({ tone: r.tone, name: r.name, text: r.text })) },
    { id: 'dan', name: 'Mật độ dân số', hint: 'Số người trên một km², theo số liệu công bố khi sắp xếp tỉnh năm 2025. Màu càng đậm càng đông.', fill: (id) => (isle(id) ? [1, 80] : [2, steps(density(id), [100, 200, 400, 1000])]), value: (id) => (isle(id) ? '' : num(density(id))) },
    { id: 'nui-song', name: 'Núi và sông', hint: 'Bấm một chấm để xem. Vị trí gần đúng.', fill: (id) => (isle(id) ? [1, 80] : [3, 12]), points: ['vn-fansipan', 'vn-hoang-lien-son', 'vn-dong-van', 'vn-ba-be', 'vn-truong-son', 'vn-phong-nha', 'vn-hai-van', 'vn-lam-vien', 'vn-song-hong', 'vn-song-ma', 'vn-song-lam', 'vn-song-thu-bon', 'vn-song-ba', 'vn-song-dong-nai', 'vn-song-cuu-long'] },
    { id: 'dao', name: 'Biển và đảo', hint: 'Bấm một đảo để xem. Hai quần đảo Hoàng Sa và Trường Sa ở phía đông.', fill: (id) => (isle(id) ? [1, 80] : [0, 12]), points: ['vn-ha-long', 'vn-cat-ba', 'vn-bach-long-vi', 'vn-con-co', 'vn-ly-son', 'vn-phu-quy', 'vn-con-dao', 'vn-phu-quoc'] },
    { id: 'di-san', name: 'Di sản thế giới', hint: 'Chín di sản được UNESCO ghi danh. Bấm một chấm để xem.', fill: (id) => (isle(id) ? [1, 80] : [4, 12]), points: ['vn-ha-long', 'vn-phong-nha', 'ds-trang-an', 'ds-thang-long', 'ds-nha-ho', 'ds-hue', 'ds-hoi-an', 'ds-my-son', 'ds-yen-tu'] },
    { id: 'sach', name: 'Sách trong tủ', hint: 'Màu càng đậm càng nhiều sách nhắc tới nơi đó trong tủ.', fill: (id, n) => (isle(id) ? [1, 80] : [3, steps(n, [3, 8, 20, 50])]), value: (id, n) => (isle(id) ? '' : String(n)) },
  ],
  detail: (id) => {
    const u = VN_UNITS[id]
    if (!u) return []
    return [
      `${u.city ? 'Thành phố trực thuộc trung ương' : 'Tỉnh'}, ${VN_REGIONS.find((r) => r.id === u.region)!.name}. ${u.from ? `Hợp từ ${u.from}.` : 'Giữ nguyên ranh giới khi sắp xếp năm 2025.'}`,
      `${num(u.area)} km², ${num(u.pop)} người. Trung tâm hành chính: phường ${u.seat}.`,
    ]
  },
  credit: { text: 'Ranh giới ghép từ các tỉnh cũ trong ', name: 'vietnam-map-svg', url: 'https://github.com/StephenTruong110/vietnam-map-svg', tail: ' của StephenTruong110 (CC BY-NC 4.0). Bản đồ chỉ để tra cứu; các đảo ở hai quần đảo vẽ bằng chấm, không theo tỷ lệ.' },
}

export const TG_MAP: MapDef = {
  page: GEO_WORLD,
  label: 'Bản đồ thế giới theo khu vực',
  views: [
    { id: 'all', name: 'Toàn thế giới', box: TG_BOX },
    { id: 'a', name: 'Châu Á', box: [1130, 130, 700, 470] },
    { id: 'au', name: 'Châu Âu, Địa Trung Hải', box: [790, 60, 480, 330] },
    { id: 'phi', name: 'Châu Phi', box: [770, 290, 520, 520] },
    { id: 'my', name: 'Châu Mỹ', box: [180, 60, 760, 850] },
    { id: 'uc', name: 'Châu Đại Dương', box: [1430, 470, 560, 400] },
  ],
  shapes: TG_SHAPES,
  names: Object.fromEntries(Object.entries(TG_REGIONS).map(([k, r]) => [k, r.name])),
  points: TG_POINTS,
  always: Object.keys(TG_REGIONS),
  notes: [
    { text: 'Hoàng Sa', full: 'Quần đảo Hoàng Sa (Việt Nam)', x: TG_POINTS['vn-hoang-sa'][0], y: TG_POINTS['vn-hoang-sa'][1], item: 'dia-ly-viet-nam/vn-hoang-sa' },
    { text: 'Trường Sa', full: 'Quần đảo Trường Sa (Việt Nam)', x: TG_POINTS['vn-truong-sa'][0], y: TG_POINTS['vn-truong-sa'][1], item: 'dia-ly-viet-nam/vn-truong-sa' },
  ],
  dots: [TG_POINTS['vn-hoang-sa'], TG_POINTS['vn-truong-sa']],
  sphere: TG_SPHERE,
  lines: TG_LINES,
  layers: [
    { id: 'khu-vuc', name: 'Khu vực', hint: 'Bấm một khu vực để xem. Bản đồ gộp theo khu vực, không vẽ biên giới từng nước; cách xếp vài nước ở rìa chỉ là quy ước.', fill: (id) => [TG_REGIONS[id].tone, 34] },
    { id: 'khi-hau', name: 'Vòng vĩ tuyến', hint: 'Giữa hai chí tuyến là vùng nóng, từ chí tuyến tới vòng cực là vùng ôn hòa, quanh hai cực là vùng lạnh.', fill: () => [3, 12], lines: true },
    { id: 'nui-song', name: 'Núi, sông, sa mạc', hint: 'Bấm một chấm để xem. Vị trí gần đúng, đặt ở một điểm giữa dãy núi hay dòng sông.', fill: () => [3, 14], points: GEO_WORLD.items.filter((i) => i.lane === 'nui-song').map((i) => i.id) },
    { id: 'bien', name: 'Đại dương, eo biển', hint: 'Bấm một chấm để xem đại dương hoặc cửa ngõ trên biển.', fill: () => [0, 12], points: GEO_WORLD.items.filter((i) => i.lane === 'bien').map((i) => i.id) },
    { id: 'sach', name: 'Sách trong tủ', hint: 'Màu càng đậm càng nhiều sách nhắc tới khu vực đó trong tủ.', fill: (_, n) => [3, steps(n, [5, 15, 40, 100])], value: (_, n) => String(n) },
  ],
  credit: { text: 'Đường bờ biển từ ', name: 'Natural Earth', url: 'https://www.naturalearthdata.com/', tail: ' (phạm vi công cộng), tỷ lệ rất nhỏ nên thiếu nhiều đảo.' },
}
export const MAPS: Partial<Record<Knowledge['key'], MapDef>> = { 'dia-ly-viet-nam': VN_MAP, 'dia-ly-the-gioi': TG_MAP }
