import { driveFetch } from '../data/driveFetch'
import { useEffect, useMemo, useRef, useState } from 'react'
import { driveErrorText, driveExportUrl, driveMediaUrl, type DocKind } from '../data/configStore'
import { placeKey } from '../data/lastPage'

const posKey = (id: string) => placeKey('doc', id)
const PREF_KEY = 'pochacco-library:doc-reader'
type Prefs = { size: number; spacing: number }
const loadPrefs = (): Prefs => {
  try {
    return { size: 100, spacing: 1.6, ...JSON.parse(localStorage.getItem(PREF_KEY) ?? '{}') }
  } catch {
    return { size: 100, spacing: 1.6 }
  }
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** Văn bản thuần: dòng trống ngăn đoạn; dòng Markdown bắt đầu bằng # thành tiêu đề. */
const textToHtml = (t: string) =>
  t
    .replace(/\r\n?/g, '\n')
    .split(/\n{2,}/)
    .map((block) => {
      const h = block.match(/^(#{1,3})\s+(.+)$/)
      if (h && !block.includes('\n')) return `<h${h[1].length}>${esc(h[2])}</h${h[1].length}>`
      return `<p>${esc(block).replace(/\n/g, '<br>')}</p>`
    })
    .join('\n')

/** Bỏ mọi script và thuộc tính sự kiện; khung đọc vốn đã chặn script, đây là lớp bảo vệ thứ hai. */
const clean = (html: string) => {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  doc.querySelectorAll('script, iframe, object, embed, base, form, link, meta[http-equiv]').forEach((n) => n.remove())
  doc.querySelectorAll('*').forEach((el) => {
    for (const a of [...el.attributes]) {
      if (/^on/i.test(a.name) || (/^(href|src|xlink:href)$/i.test(a.name) && /^\s*javascript:/i.test(a.value))) el.removeAttribute(a.name)
    }
  })
  return { head: doc.head.innerHTML, body: doc.body.innerHTML }
}

/** Khung đọc chỉ được hiện chữ, ảnh và định dạng có sẵn trong tệp; không tải mã hay bảng định dạng từ nơi khác. */
const FRAME_CSP = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: blob: https:; style-src 'unsafe-inline'; font-src 'self' data:">`

const frameCss = ({ size, spacing }: Prefs) => `
  @font-face { font-family: 'Noto Serif'; src: url('${new URL(`${import.meta.env.BASE_URL}hoc-phat/fonts/noto-serif-reader.woff2`, location.href).href}') format('woff2'); font-weight: 400 700; font-display: swap; }
  html { color-scheme: light; background: #fffaf2; }
  body { box-sizing: border-box; max-width: 780px !important; margin: 0 auto !important; padding: 28px 24px 64px !important;
    background: #fffaf2 !important; color: #2b2320; font-family: 'Noto Serif', 'Times New Roman', serif; zoom: ${size / 100}; }
  p, li, blockquote, td { line-height: ${spacing} !important; }
  p { text-align: justify; hyphens: auto; }
  img, svg, table { max-width: 100% !important; height: auto; }
  table { border-collapse: collapse; } td, th { border: 1px solid #d8cfc4; padding: 4px 8px; vertical-align: top; }
  pre { white-space: pre-wrap; }
  a { color: #b3402f; }
  ::selection { background: rgba(233, 169, 59, 0.45); }
  @media (max-width: 600px) { body { padding: 16px 14px 48px !important; } }
`

type Heading = { label: string; depth: number; el: Element }

/**
 * Trình đọc văn bản: Google Docs (xuất HTML qua Drive API), DOCX (chuyển bằng mammoth), HTML, TXT/MD.
 * Nội dung hiện trong khung cách ly không chạy script; có mục lục theo tiêu đề, cỡ chữ, giãn dòng,
 * nhớ vị trí đọc và bôi đen để trích dẫn.
 */
export default function DocReader({
  fileId,
  kind,
  apiKey,
  headers,
  onQuote,
  onPlace,
}: {
  fileId: string
  kind: DocKind
  apiKey: string
  headers?: Record<string, string>
  onQuote?: (text: string, where: { chapter?: string }) => void
  onPlace?: (pos: string, fraction: number) => void
}) {
  const frameRef = useRef<HTMLIFrameElement>(null)
  const [html, setHtml] = useState<{ head: string; body: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs)
  const [toc, setToc] = useState<Heading[]>([])
  const [cur, setCur] = useState(-1)
  const placeCb = useRef(onPlace)
  placeCb.current = onPlace
  const [pct, setPct] = useState(0)
  const [sel, setSel] = useState('')
  const tocRef = useRef<Heading[]>([])
  const prefsRef = useRef(prefs)
  prefsRef.current = prefs
  const headerKey = JSON.stringify(headers ?? {})

  // --- Tải và chuyển tệp sang HTML ---
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const url = kind === 'gdoc' ? driveExportUrl(fileId, apiKey) : driveMediaUrl(fileId, apiKey)
        const res = await driveFetch(url, { headers: JSON.parse(headerKey) as Record<string, string> })
        if (!res.ok) throw new Error(await driveErrorText(res))
        let out: string
        if (kind === 'docx') {
          const buf = await res.arrayBuffer()
          const { default: mammoth } = await import('mammoth/mammoth.browser.js')
          const r = await mammoth.convertToHtml({ arrayBuffer: buf })
          out = r.value
        } else if (kind === 'text') out = textToHtml(await res.text())
        else out = await res.text()
        if (!cancelled) setHtml(clean(out))
      } catch (e) {
        if (!cancelled) setError((e as Error).message || 'Không tải được tệp từ Google Drive.')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [fileId, kind, apiKey, headerKey])

  const doc = () => frameRef.current?.contentDocument ?? null

  // --- Khi khung đã có nội dung: mục lục, vị trí, bôi đen ---
  const onLoad = () => {
    const d = doc()
    if (!d) return
    const hs: Heading[] = [...d.querySelectorAll('h1, h2, h3, p.title')]
      .map((el) => ({ label: (el.textContent ?? '').replace(/\s+/g, ' ').trim(), depth: el.tagName === 'H2' ? 1 : el.tagName === 'H3' ? 2 : 0, el }))
      .filter((h) => h.label)
    tocRef.current = hs
    setToc(hs)
    const win = d.defaultView!
    const se = d.scrollingElement ?? d.documentElement
    const update = () => {
      const max = se.scrollHeight - win.innerHeight
      const f = max > 0 ? se.scrollTop / max : 1
      setPct(Math.round(f * 100))
      let idx = -1
      tocRef.current.forEach((h, i) => {
        if (h.el.getBoundingClientRect().top < 80) idx = i
      })
      setCur(idx)
      try {
        localStorage.setItem(posKey(fileId), String(f))
        placeCb.current?.(String(f), f)
      } catch {
        /* bỏ qua */
      }
    }
    try {
      const f = Number(localStorage.getItem(posKey(fileId)))
      if (f > 0) se.scrollTop = f * (se.scrollHeight - win.innerHeight)
    } catch {
      /* bỏ qua */
    }
    win.addEventListener('scroll', update, { passive: true })
    d.addEventListener('selectionchange', () => setSel(d.getSelection()?.toString().trim() ?? ''))
    update()
  }

  // Đổi cỡ chữ/giãn dòng: chỉ thay khối CSS trong khung, giữ nguyên vị trí đọc.
  useEffect(() => {
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify(prefs))
    } catch {
      /* bỏ qua */
    }
    const st = doc()?.getElementById('pochacco-style')
    if (st) st.textContent = frameCss(prefs)
  }, [prefs])

  const chapterOfSelection = (): string | undefined => {
    const d = doc()
    const range = d?.getSelection()?.rangeCount ? d.getSelection()!.getRangeAt(0) : null
    if (!range) return undefined
    let found: Heading | undefined
    for (const h of tocRef.current) {
      // Tiêu đề nằm trước điểm đầu đoạn bôi đen.
      if (h.el.compareDocumentPosition(range.startContainer) & Node.DOCUMENT_POSITION_FOLLOWING || h.el.contains(range.startContainer)) found = h
    }
    return found?.label
  }

  // Khung chỉ dựng lại khi nội dung đổi; cỡ chữ đổi bằng cách thay khối CSS bên trong.
  const srcDoc = useMemo(
    () =>
      html
        ? `<!doctype html><html><head><meta charset="utf-8">${FRAME_CSP}<base target="_blank">${html.head}<style id="pochacco-style">${frameCss(prefsRef.current)}</style></head><body>${html.body}</body></html>`
        : undefined,
    [html],
  )

  if (error)
    return (
      <div className="pdf-error">
        <p>{error}</p>
      </div>
    )

  return (
    <div className="pdf-reader book-reader doc-reader">
      <div className="pdf-tools">
        {toc.length > 1 && (
          <select
            className="toc-select"
            value={cur >= 0 ? String(cur) : ''}
            onChange={(e) => {
              const h = toc[Number(e.target.value)]
              h?.el.scrollIntoView({ block: 'start' })
            }}
            aria-label="Mục lục"
          >
            {cur < 0 && <option value="">Mục lục…</option>}
            {toc.map((t, i) => (
              <option key={i} value={i}>
                {'  '.repeat(t.depth)}
                {t.label.length > 80 ? `${t.label.slice(0, 80)}…` : t.label}
              </option>
            ))}
          </select>
        )}
        <span className="zoom-label">{html ? `${pct}%` : ''}</span>
        <div className="pdf-zoom" role="group" aria-label="Cỡ chữ">
          <button className="pg" onClick={() => setPrefs((p) => ({ ...p, size: Math.max(70, p.size - 10) }))} title="Chữ nhỏ hơn">
            A−
          </button>
          <button className="pg" onClick={() => setPrefs((p) => ({ ...p, size: Math.min(220, p.size + 10) }))} title="Chữ lớn hơn">
            A+
          </button>
          <button
            className="pg fit"
            onClick={() => setPrefs((p) => ({ ...p, spacing: p.spacing >= 2 ? 1.3 : Math.round((p.spacing + 0.3) * 10) / 10 }))}
            title="Đổi khoảng cách dòng"
          >
            Giãn dòng {prefs.spacing}
          </button>
        </div>
        {onQuote && (
          <button
            className="secondary small-btn"
            disabled={!sel}
            title={sel ? 'Ghi đoạn đang bôi đen thành trích dẫn' : 'Bôi đen một đoạn chữ để trích dẫn'}
            onClick={() => onQuote(sel.replace(/\s*\n\s*/g, ' ').replace(/\s{2,}/g, ' '), { chapter: chapterOfSelection() })}
          >
            Trích đoạn đã chọn
          </button>
        )}
      </div>
      <div className="book-host">
        {srcDoc ? (
          <iframe
            ref={frameRef}
            className="doc-frame"
            title="Nội dung văn bản"
            sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
            srcDoc={srcDoc}
            onLoad={onLoad}
          />
        ) : (
          <div className="reader-loading">Đang mở văn bản…</div>
        )}
      </div>
      {cur >= 0 && toc[cur] && <div className="book-status">{toc[cur].label}</div>}
    </div>
  )
}
