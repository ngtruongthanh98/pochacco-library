import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { quoteWithCite } from '../data/cite'
import type { StoreConfig } from '../data/githubStore'
import { exportText, findGaps, gapText, inOrder, labelPlace, loadPhotoUrl, loadScan, pageName, repeated, saveScan, SCAN_KINDS, scanText, type Gap, type ScanKind, type ScanPage } from '../data/scan'
import { noteKey, pieces, splitNotes, stripMarks } from '../data/scanNotes'
import { compileQuery, searchText } from '../search/textSearch'
import type { Book } from '../types/book'
import { ConfirmDialog } from './ConfirmDialog'
import { CopyBtn, QuoteForm, type ExcerptActions } from './Quotes'
import PhotoView from './PhotoView'
import ScanAdd from './ScanAdd'

const STATE = (p: ScanPage): { label: string; cls: string } =>
  p.text === undefined
    ? { label: 'Chưa đọc chữ', cls: 'none' }
    : p.checked
      ? { label: 'Đã soát với ảnh', cls: 'ok' }
      : p.by === 'ocr'
        ? { label: 'Máy đọc nháp, cần soát', cls: 'draft' }
        : p.by === 'claude'
          ? { label: 'Claude đọc từ ảnh, chưa soát', cls: 'read' }
          : { label: 'Đã gõ tay', cls: 'read' }

/** Tô các chỗ khớp với cụm từ đang tìm. */
function Marked({ text, find }: { text: string; find: RegExp | null }) {
  if (!find) return <>{text}</>
  const parts: React.ReactNode[] = []
  let from = 0
  for (const m of text.matchAll(find)) {
    parts.push(text.slice(from, m.index), <mark key={m.index}>{m[0]}</mark>)
    from = m.index + m[0].length
  }
  return <>{parts.map((x, j) => <Fragment key={j}>{x}</Fragment>)}{text.slice(from)}</>
}

/** Chữ của trang: lời văn, rồi vạch ngang và chú thích cuối trang chữ nhỏ, như trên sách. */
function PageText({ page, find }: { page: ScanPage; find: RegExp | null }) {
  const { body, notes } = useMemo(() => splitNotes(page), [page])
  const [lit, setLit] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const byKey = new Map(notes.map((n) => [noteKey(n), n]))
  const show = (key: string) => {
    setLit(key)
    box.current?.querySelector(`[data-note="${CSS.escape(key)}"]`)?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }
  const para = (text: string) =>
    pieces(text).map((x, i) => {
      if (!x.mark) return <Marked key={i} text={x.text} find={find} />
      const note = byKey.get(x.mark)
      return note ? (
        <sup key={i} className="fn-mark"><button type="button" title={note.length > 300 ? `${note.slice(0, 300)}…` : note} aria-label={`Xem chú thích ${x.mark}`} onClick={() => show(x.mark!)}>{x.mark}</button></sup>
      ) : (
        <sup key={i} className="fn-mark">{x.mark}</sup>
      )
    })
  return (
    <div ref={box}>
      {body.map((p, i) => <p key={i}>{para(p)}</p>)}
      {notes.length > 0 && (
        <aside className="page-notes" aria-label="Chú thích cuối trang">
          {notes.map((n, i) => {
            const key = noteKey(n)
            return (
              <p key={i} data-note={key ?? undefined} className={key && key === lit ? 'lit' : undefined}>
                {key ? <><b>{key}</b>{para(n.slice(key.length))}</> : <>{i === 0 && <span className="note-cont">(tiếp trang trước) </span>}{para(n)}</>}
              </p>
            )
          })}
        </aside>
      )}
    </div>
  )
}

/** Đoạn đang bôi đen, bỏ số chú thích trên dòng. */
const selectedText = (s: Selection) => {
  const frag = s.getRangeAt(0).cloneContents()
  frag.querySelectorAll('.fn-mark, .note-cont').forEach((x) => {
    const before = x.previousSibling
    if (before?.nodeType === Node.TEXT_NODE) before.textContent = before.textContent!.trimEnd()
    x.remove()
  })
  const paras = [...frag.querySelectorAll('p')]
  return (paras.length ? paras.map((p) => p.textContent ?? '').join('\n\n') : (frag.textContent ?? '')).trim()
}

/** Bảng các trang: gom trang liền nhau thành khoảng, chỉ mở khoảng đang xem. */
function PageMap({ list, cur, before, tail, dup, onOpen }: { list: ScanPage[]; cur: ScanPage | null; before: Map<string, Gap>; tail: Gap | null; dup: Set<string>; onOpen: (id: string) => void }) {
  const runs = useMemo(() => {
    const out: { gap?: Gap; pages: ScanPage[] }[] = []
    for (const p of list) {
      const last = out.at(-1)
      const gap = before.get(p.id)
      if (!last || gap || (last.pages[0].kind === 'page') !== (p.kind === 'page')) out.push({ ...(gap ? { gap } : {}), pages: [p] })
      else last.pages.push(p)
    }
    return out
  }, [list, before])
  const [pick, setPick] = useState<string | null>(null)
  const [bad, setBad] = useState('')
  const jump = useRef<HTMLInputElement>(null)
  const small = list.length <= 60
  const at = runs.findIndex((r) => cur && r.pages.includes(cur))
  const strip = useRef<HTMLDivElement>(null)
  useEffect(() => {
    setPick(null)
    // Đưa số trang đang xem vào khung, không động tới cuộn của cả trang web.
    const id = requestAnimationFrame(() => {
      const box = strip.current
      const on = box?.querySelector<HTMLElement>('.on')
      if (box && on) box.scrollTop += on.getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientHeight / 2 + on.offsetHeight / 2
    })
    return () => cancelAnimationFrame(id)
  }, [cur])
  const openAt = pick === null ? at : runs.findIndex((r) => r.pages[0].id === pick)
  const chip = (p: ScanPage) => {
    const s = STATE(p)
    return (
      <button key={p.id} type="button" className={`scan-chip s-${s.cls}${p === cur ? ' on' : ''}`} aria-current={p === cur ? 'page' : undefined} title={`${pageName(p)}. ${s.label}`} onClick={() => onOpen(p.id)}>
        {p.kind === 'page' && p.label ? p.label : pageName(p)}
        {p.label && p.kind === 'page' && dup.has(p.label.toLowerCase()) && <span className="scan-dup"> trùng</span>}
      </button>
    )
  }
  const name = (r: { pages: ScanPage[] }) => {
    const [a, z] = [r.pages[0], r.pages.at(-1)!]
    return a.kind === 'page' && a.label ? `${a.label}–${z.label ?? z.after ?? ''}` : 'Ngoài số trang'
  }
  const go = () => {
    const v = jump.current!.value.trim().toLowerCase()
    if (!v) return
    const p = list.find((x) => x.kind === 'page' && x.label?.toLowerCase() === v)
    setBad(p ? '' : `Trang ${v} chưa có trong bản số hóa.`)
    if (p) onOpen(p.id)
  }
  return (
    <nav className="scan-nav" aria-label="Các trang">
      <form className="scan-jump" onSubmit={(e) => { e.preventDefault(); go() }}>
        <label>Tới trang <input ref={jump} inputMode="text" autoComplete="off" onChange={() => setBad('')} /></label>
        <button type="submit" className="secondary small-btn">Mở</button>
        {bad && <span className="small" role="status">{bad}</span>}
      </form>
      <div className="scan-map">
        {runs.map((r, i) => (
          <Fragment key={r.pages[0].id}>
            {r.gap && small && <span className="scan-gap">{gapText(r.gap)}</span>}
            {small || r.pages.length <= 2 ? r.pages.map(chip) : (
              <>
                <button type="button" className={`scan-run${i === at ? ' here' : ''}`} aria-expanded={i === openAt} onClick={() => setPick(i === openAt ? '' : r.pages[0].id)}>{name(r)} <span className="n">{r.pages.length}</span></button>
                {i === openAt && <div className="scan-chips" ref={strip}>{r.pages.map(chip)}</div>}
              </>
            )}
          </Fragment>
        ))}
        {tail && small && <span className="scan-gap">{gapText(tail)}</span>}
      </div>
    </nav>
  )
}

/** Bản số hóa một cuốn sách giấy: bản đồ trang (cả trang thiếu), ảnh chụp cạnh chữ của trang, tìm, sửa, trích dẫn. */
export default function ScanBook({ cfg, book, at, allTopics, excerptActions, onAt, onDirty, onBack }: {
  cfg: StoreConfig
  book: Book
  /** Mã trang đang xem, 'thu-<n>' hoặc rỗng */
  at: string
  allTopics: string[]
  excerptActions: ExcerptActions
  onAt: (id: string) => void
  onDirty: (dirty: boolean) => void
  onBack: () => void
}) {
  const [pages, setPages] = useState<ScanPage[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [q, setQ] = useState('')
  const [img, setImg] = useState<{ id: string; url: string | null; error?: boolean } | null>(null)
  const [full, setFull] = useState(false)
  const [side, setSide] = useState<'text' | 'photo'>('text')
  const [draft, setDraft] = useState<ScanPage | null>(null)
  const [quote, setQuote] = useState<string | null>(null)
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')
  const [asking, setAsking] = useState(false)
  const textBox = useRef<HTMLDivElement>(null)
  const viewer = useRef<HTMLElement>(null)
  const picked = useRef('')

  const load = useCallback(() => {
    setError(null)
    loadScan(cfg, book.id).then(
      (p) => {
        setPages(p)
        if (!p.some((x) => !x.gone)) setAdding(true)
      },
      (e: Error) => setError(e.message),
    )
  }, [cfg, book.id])
  useEffect(load, [load])

  const list = useMemo(() => inOrder(pages ?? []), [pages])
  const nth = /^thu-(\d+)$/.exec(at)
  const cur = (nth ? list[Number(nth[1]) - 1] : list.find((p) => p.id === at)) ?? null
  const pos = cur ? list.indexOf(cur) : -1
  useEffect(() => {
    if (nth && cur) onAt(cur.id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, cur])

  // Mở thẳng một trang (từ trích dẫn, kết quả tìm) thì đưa tới trang đó, khỏi phải cuộn qua bảng số trang.
  const landed = useRef(false)
  useEffect(() => {
    if (!pages || landed.current) return
    landed.current = true
    if (at) requestAnimationFrame(() => viewer.current?.scrollIntoView({ block: 'start' }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pages])

  const gaps = useMemo(() => findGaps(list, book.pages), [list, book.pages])
  const dup = useMemo(() => repeated(list), [list])
  const find = useMemo(() => compileQuery(q), [q])
  const found = useMemo(() => (find && list.length ? searchText(scanText(list), find) : null), [find, list])

  const open = (id: string) => {
    if (draft) return setMsg('Bạn đang sửa dở trang này. Lưu hoặc hủy rồi hãy sang trang khác.')
    setQuote(null)
    setMsg('')
    onAt(id)
    requestAnimationFrame(() => {
      if (full) viewer.current?.querySelector('.scan-text')?.scrollTo(0, 0)
      else viewer.current?.scrollIntoView({ block: 'start' })
    })
  }

  const curId = cur?.id
  const curImg = cur?.img
  useEffect(() => {
    if (!curId || !curImg) return
    let live = true
    setImg({ id: curId, url: null })
    loadPhotoUrl(cfg, book.id, curImg).then(
      (url) => live && setImg({ id: curId, url }),
      () => live && setImg({ id: curId, url: null, error: true }),
    )
    return () => {
      live = false
    }
  }, [cfg, book.id, curId, curImg])

  // Bấm nút là mất vùng bôi đen (nhất là trên điện thoại), nên nhớ lại đoạn vừa chọn trong chữ của trang.
  useEffect(() => {
    picked.current = ''
    const onSel = () => {
      const s = document.getSelection()
      if (s && !s.isCollapsed && textBox.current?.contains(s.anchorNode) && textBox.current.contains(s.focusNode)) picked.current = selectedText(s)
    }
    document.addEventListener('selectionchange', onSel)
    return () => document.removeEventListener('selectionchange', onSel)
  }, [curId])
  useEffect(() => {
    onDirty(!!draft)
    return () => onDirty(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!draft])

  // Toàn màn hình: khóa cuộn trang phía sau, Esc để thoát, mũi tên trái phải để sang trang.
  const step = useRef<(d: number) => void>(() => undefined)
  step.current = (d) => {
    const to = list[pos + d]
    if (to) open(to.id)
  }
  useEffect(() => {
    if (!full) return
    const old = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    viewer.current?.querySelector<HTMLElement>('.scan-full')?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('.dialog')) return
      const typing = (e.target as HTMLElement).closest('input, textarea, select, .photo-view')
      if (e.key === 'Escape') setFull(false)
      else if (!typing && e.key === 'ArrowLeft') step.current(-1)
      else if (!typing && e.key === 'ArrowRight') step.current(1)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = old
      window.removeEventListener('keydown', onKey)
    }
  }, [full])

  const save = async (next: ScanPage, what: string) => {
    setBusy(what)
    setMsg('')
    try {
      setPages(await saveScan(cfg, book.id, [{ ...next, at: new Date().toISOString() }], new Map(), `Số hóa: ${book.title}, ${pageName(next).toLowerCase()}`))
      setDraft(null)
      return true
    } catch (e) {
      setMsg((e as Error).message)
      return false
    } finally {
      setBusy('')
    }
  }
  const readAgain = async (p: ScanPage) => {
    if (!img?.url) return
    setBusy('Máy đang đọc chữ…')
    setMsg('')
    try {
      const { readPhoto } = await import('../data/scanOcr')
      const r = await readPhoto(await (await fetch(img.url)).blob(), book.title)
      setDraft({ ...p, text: r.text, by: 'ocr', checked: false, ...(r.head ? { head: r.head } : {}), ...(!p.label && !p.after && p.kind === 'page' && r.label ? { label: r.label } : {}) })
      setMsg('Đây là bản nháp, hãy so với ảnh rồi lưu.')
    } catch {
      setMsg('Máy không đọc được ảnh này.')
    } finally {
      setBusy('')
    }
  }
  const download = () => {
    const url = URL.createObjectURL(new Blob([exportText(book.title, list)], { type: 'text/plain;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `${book.title.replace(/[^\p{L}\p{N} ._-]+/gu, '').trim()}.txt`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const numbered = list.filter((p) => p.kind === 'page' && labelPlace(p.label)).length
  const unread = list.filter((p) => p.text === undefined).length
  const drafts = list.filter((p) => p.text !== undefined && p.by === 'ocr' && !p.checked).length
  const badLabel = !!draft && draft.kind === 'page' && ((!!draft.label && !labelPlace(draft.label)) || (!draft.label && !!draft.after && !labelPlace(draft.after)))
  const cite = cur?.kind === 'page' ? cur.label : undefined

  return (
    <article className="card scan-book">
      <button className="link back" onClick={onBack}>← Về trang sách</button>
      <header>
        <h2>Bản số hóa</h2>
        <p className="scan-title">{book.title}</p>
        {list.length > 0 && (
          <p className="muted small">
            {list.length} ảnh, trong đó {numbered} trang có số
            {gaps.missing ? `; còn thiếu ${gaps.missing} trang${book.pages ? '' : ' ở giữa'}` : ''}.
            {!book.pages && ' Sách chưa ghi tổng số trang nên chưa biết thiếu bao nhiêu trang ở cuối.'}
            {unread ? ` ${unread} ảnh chưa đọc chữ.` : ''}
            {drafts ? ` ${drafts} trang máy đọc nháp cần soát.` : ''}
          </p>
        )}
      </header>
      {error && <p className="error" role="alert">{error} <button className="link" onClick={load}>Thử lại</button></p>}
      {!pages && !error && <p className="muted">Đang mở bản số hóa…</p>}

      {pages && adding && <ScanAdd cfg={cfg} book={book} pages={pages} onSaved={setPages} onDirty={onDirty} onClose={(saved) => { setAdding(false); if (!saved && !list.length) onBack() }} />}
      {pages && !adding && (
        <div className="scan-tools">
          <button className="small-btn" onClick={() => setAdding(true)}>Thêm ảnh trang</button>
          {list.length > 0 && <button className="secondary small-btn" onClick={download}>Tải chữ (.txt)</button>}
        </div>
      )}

      {list.length > 0 && !adding && (
        <>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm trong bản số hóa này" aria-label="Tìm trong bản số hóa này" />
          {found && (
            <div aria-live="polite">
              {found.total ? <p className="small"><b>{found.total}</b> chỗ có “{q.trim()}”.</p> : <p className="muted small">Không thấy “{q.trim()}” trong các trang đã có chữ.</p>}
              <ul className="scan-hits">
                {found.hits.slice(0, 30).map((h, i) => {
                  const p = list[h.pdf - 1]
                  return (
                    <li key={i}>
                      <button type="button" onClick={() => open(p.id)}>
                        <b>{pageName(p)}</b>
                        <span>…{h.before.slice(-70)}<mark>{h.match}</mark>{h.after.slice(0, 90)}…</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}

          <PageMap list={list} cur={cur} before={gaps.before} tail={gaps.tail} dup={dup} onOpen={open} />
          {!cur && <p className="muted">Chọn một trang để xem ảnh và chữ.</p>}
        </>
      )}

      {cur && !adding && (
        <section className={`scan-view${full ? ' full' : ''}`} ref={viewer} {...(full ? { role: 'dialog', 'aria-modal': true, 'aria-label': `${pageName(cur)}, toàn màn hình` } : {})}>
          <div className="scan-bar">
            <button type="button" className="secondary small-btn" disabled={pos <= 0} onClick={() => open(list[pos - 1].id)}>← Trước</button>
            <h3>{pageName(cur)}</h3>
            <button type="button" className="secondary small-btn" disabled={pos >= list.length - 1} onClick={() => open(list[pos + 1].id)}>Sau →</button>
          </div>
          <div className="scan-head">
          <p className="small scan-state">
            <span className={`scan-dot s-${STATE(cur).cls}`} aria-hidden="true" /> {STATE(cur).label}
            {cur.kind === 'page' && cur.title ? ` · ${cur.title}` : ''}
          </p>
          <div className="scan-sides" role="group" aria-label="Phần đang xem">
            <button type="button" className={`fmt-pill${side === 'text' ? ' active' : ''}`} aria-pressed={side === 'text'} onClick={() => setSide('text')}>Chữ</button>
            <button type="button" className={`fmt-pill${side === 'photo' ? ' active' : ''}`} aria-pressed={side === 'photo'} onClick={() => setSide('photo')}>Ảnh chụp</button>
          </div>
          <button type="button" className="secondary small-btn scan-full" aria-pressed={full} onClick={() => setFull(!full)}>{full ? 'Thoát toàn màn hình' : 'Xem toàn màn hình'}</button>
          </div>
          <div className={`scan-pair show-${side}`}>
            <div className="scan-photo">
              {img?.id === cur.id && img.url ? (
                <PhotoView key={img.url} url={img.url} alt={`Ảnh chụp ${pageName(cur).toLowerCase()}`} full={full} />
              ) : (
                <p className="muted">{img?.error ? 'Không tải được ảnh. Kiểm tra mạng rồi mở lại trang này.' : 'Đang tải ảnh…'}</p>
              )}
            </div>
            <div className="scan-text">
              {draft ? (
                <form className="scan-edit" onSubmit={(e) => { e.preventDefault(); if (!badLabel) void save(draft, 'Đang lưu…') }}>
                  <label>Vị trí
                    <select value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as ScanKind })}>
                      {SCAN_KINDS.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}
                    </select>
                  </label>
                  {draft.kind === 'page' && (
                    <div className="scan-item-row">
                      <label>Số trang<input value={draft.label ?? ''} placeholder="53, iv" onChange={(e) => setDraft({ ...draft, label: e.target.value.trim().toLowerCase() || undefined })} /></label>
                      {!draft.label && <label>hoặc đứng sau trang<input value={draft.after ?? ''} onChange={(e) => setDraft({ ...draft, after: e.target.value.trim().toLowerCase() || undefined })} /></label>}
                    </div>
                  )}
                  {badLabel && <p className="error">Ghi số thường (53) hoặc số La Mã (iv).</p>}
                  <label>Tên mục<input value={draft.title ?? ''} onChange={(e) => setDraft({ ...draft, title: e.target.value || undefined })} /></label>
                  <label>Chữ trên trang<textarea rows={16} value={draft.text ?? ''} onChange={(e) => setDraft({ ...draft, text: e.target.value, by: draft.by === 'claude' && e.target.value === cur.text ? 'claude' : 'manual' })} /></label>
                  <label>Ghi chú<input value={draft.note ?? ''} onChange={(e) => setDraft({ ...draft, note: e.target.value || undefined })} /></label>
                  <label className="check"><input type="checkbox" checked={!!draft.checked} onChange={(e) => setDraft({ ...draft, checked: e.target.checked })} />Đã soát với ảnh</label>
                  <div className="actions">
                    <button type="button" className="secondary" disabled={!!busy} onClick={() => { setDraft(null); setMsg('') }}>Hủy</button>
                    <button type="submit" disabled={!!busy || badLabel}>{busy || 'Lưu'}</button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="scan-body" ref={textBox}>
                    {cur.text ? <PageText key={cur.id} page={cur} find={find} /> : <p className="muted">{cur.text === '' ? 'Trang này không có chữ.' : 'Chưa đọc chữ trang này.'}</p>}
                  </div>
                  {cur.note && <p className="muted small">Ghi chú: {cur.note}</p>}
                  <div className="quote-actions">
                    {cur.text && (
                      <>
                        <button type="button" className="icon-btn txt" onClick={() => setQuote(picked.current || stripMarks(splitNotes(cur).body.join('\n\n')) || cur.text!)}>Lưu trích dẫn</button>
                        <CopyBtn text={quoteWithCite(book, { text: cur.text, page: cite } as never)} label="Chép cả trang kèm nguồn" />
                      </>
                    )}
                    <button type="button" className="icon-btn txt" disabled={!!busy} onClick={() => setDraft(cur)}>Sửa</button>
                    {!cur.text && <button type="button" className="icon-btn txt" disabled={!!busy || !img?.url} onClick={() => void readAgain(cur)}>Máy đọc nháp</button>}
                    {cur.text !== undefined && !cur.checked && <button type="button" className="icon-btn txt" disabled={!!busy} onClick={() => void save({ ...cur, checked: true }, 'Đang lưu…')}>Đánh dấu đã soát</button>}
                    <button type="button" className="icon-btn txt" disabled={!!busy} onClick={() => setAsking(true)}>Xóa trang</button>
                  </div>
                  {cur.text && quote === null && <p className="muted small">Bôi đen một đoạn rồi bấm “Lưu trích dẫn” để chỉ lấy đoạn đó. Số chú thích trong đoạn được bỏ tự động.</p>}
                  {quote !== null && (
                    <QuoteForm
                      key={quote}
                      book={book}
                      prefill={{ text: quote, page: cite, pageSource: 'print', source: { scan: cur.id } }}
                      allTopics={allTopics}
                      onCancel={() => setQuote(null)}
                      onSave={async (ex) => {
                        await excerptActions.onSave(ex)
                        setQuote(null)
                        setMsg('Đã lưu trích dẫn.')
                      }}
                    />
                  )}
                </>
              )}
              {busy && !draft && <p className="small" role="status">{busy}</p>}
              {msg && <p className="small" role="status">{msg}</p>}
            </div>
          </div>
        </section>
      )}
      {asking && cur && (
        <ConfirmDialog
          title={`Xóa ${pageName(cur).toLowerCase()} khỏi bản số hóa?`}
          text="Ảnh và chữ của trang này sẽ bị xóa khỏi thư viện."
          confirmLabel="Xóa trang"
          danger
          onConfirm={() => {
            setAsking(false)
            const near = list[pos + 1] ?? list[pos - 1]
            const { text: _t, head: _h, note: _n, ...rest } = cur
            void save({ ...rest, gone: true }, 'Đang xóa…').then((ok) => ok && onAt(near?.id ?? ''))
          }}
          onCancel={() => setAsking(false)}
        />
      )}
    </article>
  )
}
