import { useCallback, useEffect, useRef, useState } from 'react'

type Size = { w: number; h: number }
type View = { k: number; x: number; y: number }
const MAX = 6
const TAP = 2.5

/** Đặt ảnh sao cho không hở mép; ảnh nhỏ hơn khung thì nằm giữa. */
export const clampView = (v: View, box: Size, base: Size): View => {
  const k = Math.min(MAX, Math.max(1, v.k))
  const fit = (pos: number, frame: number, size: number) => (size <= frame ? (frame - size) / 2 : Math.min(0, Math.max(frame - size, pos)))
  return { k, x: fit(v.x, box.w, base.w * k), y: fit(v.y, box.h, base.h * k) }
}
/** Đổi độ phóng mà điểm (px, py) của khung vẫn nằm trên đúng chỗ đó của ảnh. */
export const zoomAt = (v: View, k: number, px: number, py: number, box: Size, base: Size): View => {
  const next = Math.min(MAX, Math.max(1, k))
  const r = next / v.k
  return clampView({ k: next, x: px - (px - v.x) * r, y: py - (py - v.y) * r }, box, base)
}

/** Ảnh trang sách: bấm để phóng đúng chỗ bấm, kéo để di chuyển, lăn chuột hoặc chụm hai ngón để phóng. */
export default function PhotoView({ url, alt, full }: { url: string; alt: string; full: boolean }) {
  const frame = useRef<HTMLDivElement>(null)
  const [img, setImg] = useState<Size | null>(null)
  const [box, setBox] = useState<Size>({ w: 0, h: 0 })
  const [view, setView] = useState<View>({ k: 1, x: 0, y: 0 })
  const [moving, setMoving] = useState(false)
  const fingers = useRef(new Map<number, { x: number; y: number }>())
  const start = useRef({ x: 0, y: 0, at: 0, moved: false })

  useEffect(() => {
    const el = frame.current!
    const see = () => setBox({ w: el.clientWidth, h: el.clientHeight })
    see()
    const ro = new ResizeObserver(see)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const s = img && box.w && box.h ? Math.min(box.w / img.w, box.h / img.h) : 0
  const base = { w: (img?.w ?? 0) * s, h: (img?.h ?? 0) * s }
  const shown = clampView(view, box, base)
  const now = useRef({ box, base })
  now.current = { box, base }
  // Vào toàn màn hình thì ảnh rộng đầy khung, bắt đầu từ đầu trang; thoát ra thì vừa khung.
  useEffect(() => {
    if (!img) return
    // Khung vừa đổi cỡ, số đo trong state chưa kịp cập nhật.
    const { clientWidth: w, clientHeight: h } = frame.current!
    const fit = Math.min(w / img.w, h / img.h)
    setBox({ w, h })
    setView({ k: full && fit > 0 ? w / (img.w * fit) : 1, x: 0, y: 0 })
  }, [full, img])
  const zoom = useCallback((k: (old: number) => number, px?: number, py?: number) => {
    const { box: b, base: a } = now.current
    setView((v) => zoomAt(clampView(v, b, a), k(v.k), px ?? b.w / 2, py ?? b.h / 2, b, a))
  }, [])
  const move = useCallback((dx: number, dy: number) => {
    const { box: b, base: a } = now.current
    setView((v) => {
      const c = clampView(v, b, a)
      return clampView({ ...c, x: c.x + dx, y: c.y + dy }, b, a)
    })
  }, [])

  // Khi ảnh còn vừa khung, lăn chuột vẫn cuộn trang; phóng to rồi hoặc giữ Ctrl thì lăn để phóng, thu.
  const zoomed = shown.k > 1.01
  useEffect(() => {
    const el = frame.current!
    const onWheel = (e: WheelEvent) => {
      if (!zoomed && !full && !e.ctrlKey) return
      e.preventDefault()
      const r = el.getBoundingClientRect()
      const d = Math.max(-60, Math.min(60, e.deltaY * (e.deltaMode ? 20 : 1)))
      zoom((k) => k * Math.exp(-d * 0.004), e.clientX - r.left, e.clientY - r.top)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [zoomed, full, zoom])

  const at = (e: React.PointerEvent) => {
    const r = frame.current!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const down = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('.photo-tools') || (e.pointerType === 'mouse' && e.button !== 0)) return
    const p = at(e)
    fingers.current.set(e.pointerId, p)
    if (fingers.current.size === 1) start.current = { ...p, at: Date.now(), moved: false }
    else start.current.moved = true
    try {
      frame.current!.setPointerCapture(e.pointerId)
    } catch {
      /* con trỏ vừa mất */
    }
  }
  const drag = (e: React.PointerEvent) => {
    const old = fingers.current.get(e.pointerId)
    if (!old) return
    const p = at(e)
    if (fingers.current.size >= 2) {
      const other = [...fingers.current].find(([id]) => id !== e.pointerId)![1]
      const before = Math.hypot(old.x - other.x, old.y - other.y)
      const after = Math.hypot(p.x - other.x, p.y - other.y)
      if (before > 0) zoom((k) => (k * after) / before, (p.x + other.x) / 2, (p.y + other.y) / 2)
      move((p.x - old.x) / 2, (p.y - old.y) / 2)
    } else {
      if (!start.current.moved && Math.hypot(p.x - start.current.x, p.y - start.current.y) < 6) return
      if (!start.current.moved) setMoving(true)
      start.current.moved = true
      move(p.x - old.x, p.y - old.y)
    }
    fingers.current.set(e.pointerId, p)
  }
  const up = (e: React.PointerEvent) => {
    if (!fingers.current.delete(e.pointerId)) return
    setMoving(false)
    if (e.type === 'pointerup' && !start.current.moved && Date.now() - start.current.at < 600) {
      const p = at(e)
      zoom(() => (zoomed ? 1 : TAP), p.x, p.y)
    }
  }
  const key = (e: React.KeyboardEvent) => {
    if (e.target !== frame.current) return
    const pan = { ArrowLeft: [80, 0], ArrowRight: [-80, 0], ArrowUp: [0, 80], ArrowDown: [0, -80] }[e.key]
    if (e.key === '+' || e.key === '=') zoom((k) => k * 1.4)
    else if (e.key === '-') zoom((k) => k / 1.4)
    else if (e.key === '0') zoom(() => 1)
    else if (e.key === 'Enter' || e.key === ' ') zoom(() => (zoomed ? 1 : TAP))
    else if (pan && zoomed) move(pan[0], pan[1])
    else return
    e.preventDefault()
  }

  return (
    <div
      ref={frame}
      className={`photo-view${zoomed ? ' zoomed' : ''}${moving ? ' moving' : ''}`}
      style={!full ? { aspectRatio: img ? `${img.w} / ${img.h}` : '3 / 4' } : undefined}
      tabIndex={0}
      role="group"
      aria-label={`${alt}. Bấm để phóng to, kéo để di chuyển.`}
      onPointerDown={down}
      onPointerMove={drag}
      onPointerUp={up}
      onPointerCancel={up}
      onKeyDown={key}
    >
      <img
        src={url}
        alt={alt}
        draggable={false}
        onLoad={(e) => setImg({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
        style={{ width: base.w ? base.w * shown.k : '100%', height: base.h ? base.h * shown.k : 'auto', transform: `translate(${shown.x}px, ${shown.y}px)` }}
      />
      <div className="photo-tools">
        <button type="button" aria-label="Thu nhỏ" disabled={!zoomed} onClick={() => zoom((k) => k / 1.4)}>−</button>
        <span aria-live="polite">{Math.round(shown.k * 100)}%</span>
        <button type="button" aria-label="Phóng to" disabled={shown.k >= MAX} onClick={() => zoom((k) => k * 1.4)}>+</button>
        {zoomed && <button type="button" onClick={() => zoom(() => 1)}>Vừa khung</button>}
      </div>
    </div>
  )
}
