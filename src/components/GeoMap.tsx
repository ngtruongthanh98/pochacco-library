import { useId, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { MAPS } from '../knowledge/maps'
import type { Knowledge } from '../knowledge/types'

const press = (f: () => void) => ({
  onClick: f,
  onKeyDown: (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    f()
  },
})

/** Bản đồ địa lý: chọn lớp, chọn miền để phóng to, bấm vùng hoặc điểm. */
export default function GeoMap({ page, counts, onItem }: { page: Knowledge['key']; counts: Map<string, number>; onItem: (ref: string) => void }) {
  const def = MAPS[page]!
  const [layerId, setLayer] = useState(def.layers[0].id)
  const [viewId, setView] = useState('all')
  const [pick, setPick] = useState<string | null>(null)
  const uid = useId()
  const layer = def.layers.find((l) => l.id === layerId)!
  const view = def.views.find((v) => v.id === viewId)!
  const whole = viewId === 'all'
  const [bx, by, bw, bh] = view.box
  const u = Math.max(bw, bh * 0.9) / 100
  const ids = Object.keys(def.shapes)
  const books = (id: string) => counts.get(id) ?? 0
  const itemOf = (id: string) => def.pointItem?.[id]?.item ?? id
  const nameOf = (id: string) => def.pointItem?.[id]?.name ?? def.names[id] ?? def.page.items.find((i) => i.id === id)?.name ?? id
  const item = pick ? def.page.items.find((i) => i.id === itemOf(pick)) : undefined
  const color = (id: string) => {
    const [tone, pct] = layer.fill(id, books(id))
    return `color-mix(in srgb, var(--t${tone}) ${pct}%, #fffdf8)`
  }
  const inView = (x: number, y: number) => x > bx && x < bx + bw && y > by && y < by + bh
  const labelled = ids.filter((id) => inView(def.shapes[id].x, def.shapes[id].y - u * 2) && (!whole || def.always.includes(id)) && !(layer.points && def.shapes[id] && !def.always.includes(id)) && !(layer.points && def.sphere))
  const list = layer.points ?? []
  const shapes = ids.map((id) => <path key={id} id={`${uid}${id}`} d={def.shapes[id].d} fill={color(id)} className={[pick === id && 'on', def.inset && def.always.includes(id) && 'isles'].filter(Boolean).join(' ') || undefined} role="button" tabIndex={0} aria-label={[nameOf(id), layer.value?.(id, books(id))].filter(Boolean).join(', ')} {...press(() => setPick(id))} />)
  return (
    <div className="kn-region kn-geo">
      <div className="topic-cloud" role="group" aria-label="Lớp bản đồ">
        {def.layers.map((l) => (
          <button
            type="button"
            key={l.id}
            className={`fmt-pill${l.id === layerId ? ' active' : ''}`}
            aria-pressed={l.id === layerId}
            onClick={() => {
              setLayer(l.id)
              setPick(null)
            }}
          >
            {l.name}
          </button>
        ))}
      </div>
      <div className="topic-cloud" role="group" aria-label="Phóng to">
        {def.views.map((v) => (
          <button type="button" key={v.id} className={`fmt-pill${v.id === viewId ? ' active' : ''}`} aria-pressed={v.id === viewId} onClick={() => setView(v.id)}>
            {v.name}
          </button>
        ))}
      </div>
      <div className="kn-region-body">
        <svg viewBox={view.box.join(' ')} style={{ '--u': `${u}px` } as CSSProperties} role="group" aria-label={def.label}>
          {def.sphere && <path d={def.sphere} className="sea" />}
          {shapes}
          {pick && def.shapes[pick] && <use href={`#${uid}${pick}`} className="ring" />}
          {layer.lines &&
            def.lines?.map((l) => (
              <g key={l.name} aria-hidden="true">
                <path d={l.d} className="grid" />
                {whole && (
                  <text x={l.x} y={l.y - u * 0.6} className="soft">
                    {l.name}
                  </text>
                )}
              </g>
            ))}
          {def.dots?.map(([x, y]) => <circle key={`${x}`} cx={x} cy={y} r={u * 0.35} className="isle" />)}
          {labelled.map((id) => {
            const s = def.shapes[id]
            const v = layer.value?.(id, books(id))
            return (
              <text key={id} x={s.x} y={s.y + (whole && !def.sphere ? u * 2.4 : 0)} aria-hidden="true">
                {nameOf(id)}
                {v && (
                  <tspan className="n" x={s.x} dy={u * 2.4}>
                    {v}
                  </tspan>
                )}
              </text>
            )
          })}
          {def.notes.filter((n) => inView(n.x, n.y)).map((n, i) => (
            <text key={n.text} x={def.dots ? n.x + u : n.x} y={def.dots ? n.y + (i ? u * 1.6 : -u * 0.2) : n.y} className={n.sea ? 'sea-name' : def.dots ? 'start' : 'soft'} aria-hidden={!n.item || undefined} {...(n.item ? { role: 'button', tabIndex: 0, 'aria-label': n.full ?? n.text, ...press(() => (n.item!.includes('/') ? onItem(n.item!) : setPick(n.item!))) } : {})}>
              {whole ? n.text : (n.full ?? n.text)}
            </text>
          ))}
          {list
            .filter((id) => def.points[id] && inView(...def.points[id]))
            .map((id) => (
              <g key={id} className={`pin${pick === id ? ' on' : ''}`} transform={`translate(${def.points[id].join(' ')})`} role="button" tabIndex={0} aria-label={nameOf(id)} {...press(() => setPick(id))}>
                <circle r={u * 1.9} className="hit" />
                <circle r={u * 0.85} />
              </g>
            ))}
          {def.inset && !whole && (
            <g className="inset" transform={`translate(${bx + bw - u * 27} ${by + u}) scale(${(u * 26) / def.views[0].box[2]})`} aria-hidden="true" onClick={() => setView('all')}>
              <rect width={def.views[0].box[2]} height={def.views[0].box[3]} />
              {ids.map((id) => (
                <use key={id} href={`#${uid}${id}`} />
              ))}
              <rect x={bx} y={by} width={bw} height={bh} className="frame" />
              <text x={1180} y={800}>
                Hoàng Sa
              </text>
              <text x={1240} y={1230}>
                Trường Sa
              </text>
            </g>
          )}
        </svg>
        <div className="kn-region-side" aria-live="polite">
          {item ? (
            <>
              <h4>{pick && def.pointItem?.[pick] ? nameOf(pick) : item.name}</h4>
              {def.detail?.(itemOf(pick!)).map((t) => (
                <p className="muted small" key={t}>
                  {t}
                </p>
              ))}
              {item.when && <p className="muted small">{item.when}</p>}
              <p>{item.line}</p>
              <button type="button" className="small-btn" onClick={() => onItem(item.id)}>
                {pick && def.pointItem?.[pick] ? `Mở trang ${item.name}` : 'Mở trang'}
                {books(item.id) ? `, có ${books(item.id)} đầu sách` : ''}
              </button>
            </>
          ) : (
            <p className="muted">{layer.hint}</p>
          )}
          {!item && layer.legend && (
            <ul className="kn-legend">
              {layer.legend.map((l, i) => (
                <li key={l.name}>
                  <i style={{ background: `color-mix(in srgb, var(--t${l.tone}) ${i === 5 ? 44 : 28}%, #fffdf8)` }} aria-hidden="true" />
                  <span>
                    <b>{l.name}</b> {l.text}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {list.length > 0 && (
            <ul className="kn-temples">
              {list.map((id) => (
                <li key={id}>
                  <button
                    type="button"
                    className="linkish"
                    aria-pressed={pick === id}
                    onClick={() => {
                      setPick(id)
                      if (def.points[id] && !inView(...def.points[id])) setView('all')
                    }}
                  >
                    {nameOf(id)}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <p className="muted small">
        {def.credit.text}
        <a href={def.credit.url} target="_blank" rel="noopener noreferrer">
          {def.credit.name}
        </a>
        {def.credit.tail}
      </p>
    </div>
  )
}
