import { useState } from 'react'
import { KHMER, NAM_BO, SHORT, STAGES, UNITS } from '../knowledge/namBo'
import { MAP_BOX, POINTS, SHAPES } from '../knowledge/namBoShapes'

type Layer = 'tinh' | 'khai-pha' | 'khmer' | 'chua' | 'sach'
const LAYERS: [Layer, string][] = [['tinh', 'Tỉnh, thành'], ['khai-pha', 'Khai phá'], ['khmer', 'Người Khmer'], ['chua', 'Chùa Khmer'], ['sach', 'Sách trong tủ']]
const IDS = Object.keys(SHAPES)
const BY = new Map(NAM_BO.items.map((i) => [i.id, i]))
const TEMPLES = NAM_BO.items.filter((i) => i.lane === 'chua' && POINTS[i.id])
const num = (n: number) => n.toLocaleString('vi-VN')
/** Đậm nhạt theo bậc, để tỉnh ít vẫn phân biệt được với tỉnh không có số liệu. */
const shade = (v: number, steps: number[]) => (v <= 0 ? 0 : 14 + steps.filter((s) => v >= s).length * 16)

/** Bản đồ Nam Bộ bấm được: chọn lớp thông tin, bấm một vùng hoặc một ngôi chùa. */
export default function RegionMap({ counts, onItem }: { counts: Map<string, number>; onItem: (id: string) => void }) {
  const [layer, setLayer] = useState<Layer>('tinh')
  const [stage, setStage] = useState(0)
  const [pick, setPick] = useState<string | null>(null)
  const stageOf = (id: string) => STAGES.findIndex((s) => s.add.includes(id))
  const books = (id: string) => counts.get(id) ?? 0
  const fill = (id: string) => {
    const mix = (tone: number, pct: number) => `color-mix(in srgb, var(--t${tone}) ${pct}%, #fffdf8)`
    if (layer === 'tinh') return mix(UNITS.find((u) => u.parts.includes(id))!.tone, 26)
    if (layer === 'khai-pha') return stageOf(id) === stage ? mix(1, 62) : stageOf(id) < stage ? mix(1, 24) : '#fffdf8'
    if (layer === 'khmer') return mix(2, shade(KHMER[id] ?? 0, [15000, 50000, 200000, 300000]))
    if (layer === 'sach') return mix(3, shade(books(id), [2, 5, 10, 20]))
    return mix(3, 10)
  }
  const label = (id: string) => (layer === 'khmer' ? (KHMER[id] ? num(KHMER[id]) : 'chưa có số') : layer === 'sach' ? `${books(id)} đầu sách` : null)
  const item = pick ? BY.get(pick) : undefined
  const unit = pick ? UNITS.find((u) => u.parts.includes(pick)) : undefined
  const st = STAGES[stage]
  return (
    <div className="kn-region">
      <div className="topic-cloud" role="group" aria-label="Lớp bản đồ">
        {LAYERS.map(([id, name]) => (
          <button
            type="button"
            key={id}
            className={`fmt-pill${layer === id ? ' active' : ''}`}
            aria-pressed={layer === id}
            onClick={() => {
              setLayer(id)
              setPick(null)
            }}
          >
            {name}
          </button>
        ))}
      </div>
      {layer === 'khai-pha' && (
        <div className="topic-cloud" role="group" aria-label="Chặng khai phá">
          {STAGES.map((s, i) => (
            <button type="button" key={s.year} className={`fmt-pill${i === stage ? ' active' : ''}`} aria-pressed={i === stage} onClick={() => setStage(i)}>
              {s.year}
            </button>
          ))}
        </div>
      )}
      <div className="kn-region-body">
        <svg viewBox={MAP_BOX} className={layer} role="group" aria-label="Bản đồ Nam Bộ">
          {IDS.map((id) => (
            <path
              key={id}
              d={SHAPES[id].d}
              fill={fill(id)}
              className={pick === id ? 'on' : undefined}
              role="button"
              tabIndex={0}
              aria-label={[SHORT[id], label(id)].filter(Boolean).join(', ')}
              onClick={() => setPick(id)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' && e.key !== ' ') return
                e.preventDefault()
                setPick(id)
              }}
            />
          ))}
          {pick && SHAPES[pick] && <path d={SHAPES[pick].d} className="ring" />}
          {IDS.map((id) => (
            <text key={id} x={SHAPES[id].x} y={SHAPES[id].y} aria-hidden="true">
              {id === 'ba-ria-vung-tau' ? (
                <>
                  <tspan x={SHAPES[id].x}>Bà Rịa –</tspan>
                  <tspan x={SHAPES[id].x} dy="22">Vũng Tàu</tspan>
                </>
              ) : (
                SHORT[id]
              )}
              {label(id) && (
                <tspan className="n" x={SHAPES[id].x} dy="21">
                  {label(id)!.replace(' đầu sách', '').replace('chưa có số', '–')}
                </tspan>
              )}
            </text>
          ))}
          {layer === 'chua' &&
            TEMPLES.map((i) => (
              <g
                key={i.id}
                className={`pin${pick === i.id ? ' on' : ''}`}
                transform={`translate(${POINTS[i.id].join(' ')})`}
                role="button"
                tabIndex={0}
                aria-label={i.name}
                onClick={() => setPick(i.id)}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter' && e.key !== ' ') return
                  e.preventDefault()
                  setPick(i.id)
                }}
              >
                <circle r="22" className="hit" />
                <circle r="10" />
              </g>
            ))}
        </svg>
        <div className="kn-region-side" aria-live="polite">
          {item ? (
            <>
              <h4>{item.name}</h4>
              {unit && (
                <p className="muted small">
                  Từ 1/7/2025 thuộc {unit.name} ({unit.parts.map((p) => SHORT[p].replace('Sài Gòn', 'TP. Hồ Chí Minh')).join(', ')} hợp lại)
                </p>
              )}
              {item.when && <p className="muted small">{item.when}</p>}
              <p>{item.line}</p>
              {layer === 'khmer' && KHMER[item.id] && <p>{num(KHMER[item.id])} người Khmer (Tổng điều tra 2019).</p>}
              <button type="button" className="small-btn" onClick={() => onItem(item.id)}>
                Mở trang{books(item.id) ? `, có ${books(item.id)} đầu sách` : ''}
              </button>
            </>
          ) : layer === 'khai-pha' ? (
            <>
              <h4>{st.year}</h4>
              <p>{st.text}</p>
              <button type="button" className="small-btn" onClick={() => onItem(st.item)}>
                Đọc về {BY.get(st.item)!.name}
              </button>
              <p className="muted small">Đậm là phần mới của chặng này, nhạt là phần đã có. Tô phỏng theo tỉnh trước 2025 và theo sử triều Nguyễn; ranh giới xưa không trùng hẳn.</p>
            </>
          ) : (
            <p className="muted">
              {layer === 'chua' ? 'Bấm một chấm đỏ để xem ngôi chùa. Vị trí gần đúng.' : layer === 'khmer' ? 'Màu càng đậm càng đông người Khmer, theo Tổng điều tra 2019; dấu – là chưa có số liệu. Bấm một vùng để xem.' : layer === 'sach' ? 'Màu càng đậm càng nhiều sách nhắc tới vùng đó trong tủ. Bấm một vùng để xem.' : 'Bấm một vùng để xem. Ranh giới vẽ theo tỉnh trước 2025, cùng màu và liền nhau là đã gộp.'}
            </p>
          )}
          {layer === 'chua' && (
            <ul className="kn-temples">
              {TEMPLES.map((i) => (
                <li key={i.id}>
                  <button type="button" className="linkish" aria-pressed={pick === i.id} onClick={() => setPick(i.id)}>
                    {i.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <p className="muted small">
        Bản đồ rút gọn từ{' '}
        <a href="https://github.com/StephenTruong110/vietnam-map-svg" target="_blank" rel="noopener noreferrer">
          vietnam-map-svg
        </a>{' '}
        của StephenTruong110 (CC BY-NC 4.0), chỉ để tra cứu, không thể hiện đủ các đảo và không dùng để xác định ranh giới.
      </p>
    </div>
  )
}
