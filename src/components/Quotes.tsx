import { lazy, Suspense, useMemo, useState } from 'react'
import { inTextCite, normTopic, pageKey, pageLabel, quoteWithCite, referenceOf, sameTopic, topicCounts } from '../data/cite'
import { useQuoteTools } from '../data/quoteContext'
import type { CheckResult } from '../data/quoteCheck'
import { exportQuotes, quoteProblems, wordFile, type Problem, type QuoteGroup } from '../data/quoteExport'
import { STYLES, type StyleId } from '../data/references'
import type { StoreConfig } from '../data/githubStore'
import { ulid } from '../data/ulid'
import { suggestTopics } from '../search/quoteInsights'
import { foldVi } from '../search/normalizeVi'
import type { Book } from '../types/book'
import { EXCERPT_ROLES, roleLabel, type Excerpt, type ExcerptRole } from '../types/excerpt'
import { ConfirmDialog } from './ConfirmDialog'

const QuoteInsights = lazy(() => import('./QuoteInsights'))

export type ExcerptActions = {
  onSave: (ex: Excerpt) => Promise<void>
  /** Lưu nhiều trích dẫn trong một lần ghi */
  onSaveMany: (list: Excerpt[], message: string) => Promise<void>
  onDelete: (ex: Excerpt) => Promise<void>
}

const copy = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

export function CopyBtn({ text, label = 'Sao chép' }: { text: string; label?: string }) {
  const [ok, setOk] = useState<boolean | null>(null)
  return (
    <button
      type="button"
      className="icon-btn txt"
      title={label === 'Chép TLTK' ? 'Chép dòng tài liệu tham khảo của sách' : undefined}
      onClick={async () => {
        setOk(await copy(text))
        setTimeout(() => setOk(null), 1600)
      }}
    >
      {ok === null ? label : ok ? 'Đã chép ✓' : 'Không chép được'}
    </button>
  )
}

// ---------------- Biểu mẫu ----------------

export function QuoteForm({
  book,
  initial,
  prefill,
  allTopics,
  onSave,
  onCancel,
}: {
  book: Book
  initial?: Excerpt
  /** Điền sẵn cho trích dẫn mới (vd: đoạn bôi đen trong trình đọc PDF) */
  prefill?: Pick<Excerpt, 'text' | 'page' | 'pageSource' | 'note' | 'source'>
  allTopics: string[]
  onSave: (ex: Excerpt) => Promise<void>
  onCancel: () => void
}) {
  const hasEbook = book.holdings.some((h) => h.kind === 'ebook')
  const [text, setText] = useState(initial?.text ?? prefill?.text ?? '')
  const [page, setPage] = useState(initial?.page ?? prefill?.page ?? '')
  const [pageSource, setPageSource] = useState<'print' | 'ebook'>(
    initial?.pageSource ?? prefill?.pageSource ?? (book.holdings.some((h) => h.kind === 'print') || !hasEbook ? 'print' : 'ebook'),
  )
  const [topics, setTopics] = useState<string[]>(initial?.topics ?? [])
  const [topicInput, setTopicInput] = useState('')
  const [note, setNote] = useState(initial?.note ?? prefill?.note ?? '')
  const [role, setRole] = useState<ExcerptRole | ''>(initial?.role ?? '')
  const { papers, newPaper } = useQuoteTools()
  const [inPapers, setInPapers] = useState<string[]>(initial?.papers ?? [])
  const [paperName, setPaperName] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const addTopic = (raw: string) => {
    const parts = raw.split(/[,;]/).map(normTopic).filter(Boolean)
    if (!parts.length) return
    setTopics((cur) => {
      const out = [...cur]
      for (const p of parts) {
        if (out.some((t) => sameTopic(t, p))) continue
        // Dùng lại cách viết đã có để chủ đề không bị tách đôi vì khác hoa/thường.
        out.push(allTopics.find((t) => sameTopic(t, p)) ?? p)
      }
      return out
    })
    setTopicInput('')
  }
  const suggestions = useMemo(() => {
    const q = foldVi(topicInput.trim())
    return allTopics.filter((t) => !topics.some((x) => sameTopic(x, t)) && (!q || foldVi(t).includes(q))).slice(0, 8)
  }, [allTopics, topics, topicInput])

  const hints = useMemo(() => suggestTopics(text, allTopics), [text, allTopics]).filter((t) => !topics.some((x) => sameTopic(x, t)))
  const addPaper = () => {
    const name = paperName?.trim()
    if (name) {
      const old = papers.find((p) => sameTopic(p.name, name))
      const id = old?.id ?? newPaper(name)
      setInPapers((c) => (c.includes(id) ? c : [...c, id]))
    }
    setPaperName(null)
  }

  const submit = async () => {
    if (!text.trim()) return setError('Chưa có nội dung trích dẫn.')
    const pending = normTopic(topicInput)
    const finalTopics = pending && !topics.some((t) => sameTopic(t, pending)) ? [...topics, allTopics.find((t) => sameTopic(t, pending)) ?? pending] : topics
    const now = new Date().toISOString()
    const ex: Excerpt = {
      id: initial?.id ?? ulid(),
      bookId: book.id,
      text: text.replace(/\r\n/g, '\n').trim(),
      ...(page.trim() ? { page: page.trim() } : {}),
      ...(hasEbook && pageSource === 'ebook' ? { pageSource: 'ebook' as const } : {}),
      ...(finalTopics.length ? { topics: finalTopics } : {}),
      ...(note.trim() ? { note: note.trim() } : {}),
      ...(role ? { role } : {}),
      ...(inPapers.length ? { papers: inPapers } : {}),
      createdAt: initial?.createdAt ?? now,
      updatedAt: now,
    }
    const from = initial ?? prefill
    const samePlace = !!from && ex.page === from.page && (ex.pageSource ?? 'print') === (from.pageSource ?? 'print')
    if (from?.source && samePlace) ex.source = from.source
    // Sửa chữ hoặc số trang thì lần đối chiếu trước không còn giá trị.
    if (initial?.check && samePlace && ex.text === initial.text) ex.check = initial.check
    setBusy(true)
    setError(null)
    try {
      await onSave(ex)
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return (
    <form
      className="quote-form"
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
    >
      <label>
        Nguyên văn trích dẫn
        <textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} autoFocus={!prefill} placeholder="Chép đúng từng chữ như trong sách…" />
      </label>
      <div className="quote-form-row">
        <label className="quote-page">
          Trang
          <input value={page} onChange={(e) => setPage(e.target.value)} placeholder="45 hoặc 45-46" inputMode="text" />
        </label>
        {hasEbook && (
          <label>
            Số trang theo
            <select value={pageSource} onChange={(e) => setPageSource(e.target.value as 'print' | 'ebook')}>
              <option value="print">Sách in (số in trên trang)</option>
              <option value="ebook">Tệp điện tử (số trang PDF)</option>
            </select>
          </label>
        )}
      </div>
      <div className="topics-field">
        <span className="label">Chủ đề</span>
        <div className="topic-input">
          {topics.map((t) => (
            <span key={t} className="topic-chip">
              {t}
              <button type="button" aria-label={`Bỏ chủ đề ${t}`} onClick={() => setTopics((c) => c.filter((x) => x !== t))}>
                ×
              </button>
            </span>
          ))}
          <input
            value={topicInput}
            onChange={(e) => {
              const v = e.target.value
              if (/[,;]$/.test(v)) addTopic(v)
              else setTopicInput(v)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                addTopic(topicInput)
              } else if (e.key === 'Backspace' && !topicInput && topics.length) setTopics((c) => c.slice(0, -1))
            }}
            placeholder={topics.length ? '' : 'Gõ chủ đề rồi Enter (vd: tha hóa, nhận thức luận)'}
            aria-label="Thêm chủ đề"
          />
        </div>
        {hints.length > 0 && !topicInput && (
          <div className="topic-suggest">
            <span className="muted small">Có trong đoạn này:</span>
            {hints.map((t) => (
              <button type="button" key={t} className="chip" onClick={() => addTopic(t)}>
                + {t}
              </button>
            ))}
          </div>
        )}
        {suggestions.length > 0 && (
          <div className="topic-suggest">
            {suggestions.map((t) => (
              <button type="button" key={t} className="chip" onClick={() => addTopic(t)}>
                + {t}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="quote-form-row">
        <label>
          Dùng làm
          <select value={role} onChange={(e) => setRole(e.target.value as ExcerptRole | '')}>
            <option value="">Chưa phân loại</option>
            {EXCERPT_ROLES.map((r) => (
              <option key={r.key} value={r.key}>
                {r.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="topics-field" role="group" aria-label="Cho bài viết">
        <span className="label">Cho bài viết</span>
        <div className="topic-suggest">
          {papers.map((p) => {
            const on = inPapers.includes(p.id)
            return (
              <button type="button" key={p.id} className={`fmt-pill${on ? ' active' : ''}`} aria-pressed={on} onClick={() => setInPapers((c) => (on ? c.filter((x) => x !== p.id) : [...c, p.id]))}>
                {p.name}
              </button>
            )
          })}
          {paperName === null ? (
            <button type="button" className="fmt-pill" onClick={() => setPaperName('')}>
              + Bài mới
            </button>
          ) : (
            <span className="paper-new">
              <input
                autoFocus
                value={paperName}
                onChange={(e) => setPaperName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter') return
                  e.preventDefault()
                  addPaper()
                }}
                placeholder="Tên bài viết"
                aria-label="Tên bài viết mới"
              />
              <button type="button" className="secondary small-btn" onClick={addPaper}>
                {paperName.trim() ? 'Tạo' : 'Thôi'}
              </button>
            </span>
          )}
        </div>
        <span className="muted small">Sách sẽ tự vào danh mục tài liệu tham khảo của bài đó.</span>
      </div>
      <label>
        Ghi chú của bạn
        <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ý nghĩa, ngữ cảnh, dùng cho bài nào…" />
      </label>
      {error && <p className="error">{error}</p>}
      <div className="actions">
        <button type="button" className="secondary" onClick={onCancel} disabled={busy}>
          Hủy
        </button>
        <button type="submit" disabled={busy}>
          {busy ? 'Đang lưu…' : initial ? 'Lưu trích dẫn' : 'Thêm trích dẫn'}
        </button>
      </div>
    </form>
  )
}

// ---------------- Đối chiếu ----------------

/** key: chữ và số trang lúc đối chiếu; r = null: cuốn này chưa có chữ trong kho. */
type Checked = { key: string; r?: CheckResult | null; pass?: boolean; error?: string }
const checkKey = (e: Excerpt) => `${e.text}|${e.page ?? ''}|${e.pageSource ?? ''}`
const sourceOf = (r: CheckResult): Excerpt['source'] => (r.state === 'none' ? undefined : r.where === 'scan' ? { scan: `thu-${r.nth}` } : r.fileId ? { fileId: r.fileId, pdf: r.nth } : undefined)

async function checkOne(cfg: StoreConfig, book: Book, ex: Excerpt): Promise<Checked> {
  const { checkQuote, samePage, textEntries } = await import('../data/quoteCheck')
  const r = await checkQuote(cfg, book, ex, await textEntries(cfg))
  // Chỉ coi là xong khi đúng cả chữ lẫn số trang, và số trang là loại dẫn nguồn được.
  return { key: checkKey(ex), r, pass: r?.state === 'exact' && !!ex.page && samePage(ex, r) && (ex.pageSource ?? 'print') === r.pageSource }
}

function CheckNote({ ex, c, onFixPage }: { ex: Excerpt; c: Checked; onFixPage: (r: { page: string; pageSource: 'print' | 'ebook' }) => void }) {
  const r = c.r
  if (c.error) return <p className="error small">Không đối chiếu được: {c.error}</p>
  if (!r) return <p className="quote-check small">Cuốn này chưa có chữ trong kho nên máy không đối chiếu được. Bạn mở sách so lại rồi bấm “Đã xem bản gốc”.</p>
  const kind = r.where === 'scan' ? 'bản số hóa' : r.draft ? 'bản PDF (chữ do máy nhận dạng, có thể sai)' : 'bản PDF'
  if (r.state === 'none') return <p className="quote-check bad small">Không thấy đoạn này trong {kind} đang có. Có thể trang này chưa số hóa, hoặc trích từ ấn bản khác.</p>
  const where = r.page ? `${pageLabel(r.page)}${r.pageSource === 'ebook' ? ' của tệp PDF' : ''}` : 'một trang không có số'
  if (r.state === 'near')
    return (
      <div className="quote-check bad small">
        <p>
          Gần giống đoạn ở {where} trong {kind}, nhưng lệch {r.diff.length} chỗ:
        </p>
        <ul>
          {r.diff.slice(0, 6).map((d, i) => (
            <li key={i}>
              {d.mine && d.book ? (
                <>
                  bạn ghi <del>{d.mine}</del>, sách ghi <ins>{d.book}</ins>
                </>
              ) : d.mine ? (
                <>
                  thừa <del>{d.mine}</del>
                </>
              ) : (
                <>
                  thiếu <ins>{d.book}</ins>
                </>
              )}
            </li>
          ))}
          {r.diff.length > 6 && <li>và {r.diff.length - 6} chỗ khác</li>}
        </ul>
      </div>
    )
  if (!r.page) return <p className="quote-check small">Đúng từng chữ với {kind}, ở một trang không in số.</p>
  if (ex.page && ex.pageSource !== 'ebook' && r.pageSource === 'ebook') return <p className="quote-check small">Đúng từng chữ với {kind}, ở {where}. Tệp này không cho biết số trang in, nên bạn cần tự xem lại {pageLabel(ex.page)}.</p>
  return (
    <p className="quote-check small">
      Đúng từng chữ với {kind}, ở {where}
      {ex.page ? `, còn trích dẫn ghi ${pageLabel(ex.page)}${ex.pageSource === 'ebook' ? ' của tệp PDF' : ''}` : ', trích dẫn chưa ghi trang'}.{' '}
      <button type="button" className="link" onClick={() => onFixPage(r)}>
        Ghi {where}
      </button>
    </p>
  )
}

// ---------------- Thẻ trích dẫn ----------------

export function QuoteCard({
  ex,
  book,
  showBook,
  allTopics,
  actions,
  onTopic,
  onOpenBook,
  result,
}: {
  ex: Excerpt
  book?: Book
  showBook?: boolean
  allTopics: string[]
  actions: ExcerptActions
  onTopic?: (t: string) => void
  onOpenBook?: (b: Book) => void
  /** Kết quả của lần đối chiếu cả danh sách */
  result?: Checked
}) {
  const { cfg, papers, openSource } = useQuoteTools()
  const [mine, setMine] = useState<Checked>()
  const [checking, setChecking] = useState(false)
  const [editing, setEditing] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [more, setMore] = useState(false)
  // Kết quả cũ không còn đúng khi chữ hoặc số trang đã đổi.
  const shown = [mine, result].find((r) => r && r.key === checkKey(ex))
  const used = papers.filter((p) => ex.papers?.includes(p.id))
  const source = ex.source ?? (book && shown?.r ? sourceOf(shown.r) : undefined)
  const canOpen = !!book && !!source && ('scan' in source || book.holdings.some((h) => h.kind === 'ebook' && h.fileId === source.fileId))
  const guard = async (work: () => Promise<Checked | undefined>) => {
    setChecking(true)
    try {
      setMine(await work())
    } catch (e) {
      setMine({ key: checkKey(ex), error: (e as Error).message })
    }
    setChecking(false)
  }
  const check = () =>
    guard(async () => {
      const r = await checkOne(cfg!, book!, ex)
      if (r.pass) await actions.onSave({ ...ex, check: { by: 'text', at: new Date().toISOString() } })
      return r
    })
  const fixPage = (r: { page: string; pageSource: 'print' | 'ebook' }) =>
    guard(async () => {
      const { pageSource: _old, ...rest } = ex
      const now = new Date().toISOString()
      await actions.onSave({ ...rest, page: r.page, ...(r.pageSource === 'ebook' ? { pageSource: 'ebook' as const } : {}), check: { by: 'text', at: now }, updatedAt: now })
      return undefined
    })
  const seen = () =>
    guard(async () => {
      await actions.onSave({ ...ex, check: { by: 'me', at: new Date().toISOString() } })
      return undefined
    })
  if (editing && book)
    return (
      <li className="quote editing">
        <QuoteForm
          book={book}
          initial={ex}
          allTopics={allTopics}
          onCancel={() => setEditing(false)}
          onSave={async (e) => {
            await actions.onSave(e)
            setEditing(false)
          }}
        />
      </li>
    )
  return (
    <li className="quote">
      <blockquote>
        {ex.text.split(/\n\s*\n/).map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </blockquote>
      <div className="quote-meta">
        {ex.page && (
          <span className="quote-page-tag">
            {pageLabel(ex.page)}
            {ex.pageSource === 'ebook' ? ' (PDF)' : ''}
          </span>
        )}
        {ex.role && <span className="quote-role">{roleLabel(ex.role)}</span>}
        {showBook &&
          (book ? (
            <button type="button" className="linkish quote-book" onClick={() => onOpenBook?.(book)}>
              {book.title}
              {book.year ? ` (${book.year})` : ''}
            </button>
          ) : (
            <span className="muted">(sách đã bị xóa)</span>
          ))}
      </div>
      {!!ex.topics?.length && (
        <div className="quote-topics">
          {ex.topics.map((t) =>
            onTopic ? (
              <button key={t} type="button" className="topic-chip link-chip" onClick={() => onTopic(t)}>
                {t}
              </button>
            ) : (
              <span key={t} className="topic-chip">
                {t}
              </span>
            ),
          )}
        </div>
      )}
      {used.length > 0 && <p className="muted small quote-papers">Dùng cho: {used.map((p) => p.name).join('; ')}</p>}
      {ex.note && <p className="quote-note">{ex.note}</p>}
      {ex.check && (
        <p className="small quote-ok">
          ✓ {ex.check.by === 'me' ? 'Bạn đã xem bản gốc' : 'Khớp với chữ của sách trong kho'} ({new Date(ex.check.at).toLocaleDateString('vi-VN')})
        </p>
      )}
      {shown && (shown.error || !ex.check) && <CheckNote ex={ex} c={shown} onFixPage={(r) => void fixPage(r)} />}
      <div className="quote-actions">
        <CopyBtn text={quoteWithCite(book, ex)} label="Chép trích dẫn" />
        {canOpen && (
          <button type="button" className="icon-btn txt" onClick={() => openSource(book!, source!)}>
            Mở trang gốc
          </button>
        )}
        {book && cfg && !ex.check && (
          <>
            <button type="button" className="icon-btn txt" disabled={checking} onClick={() => void check()}>
              {checking ? 'Đang đối chiếu…' : 'Đối chiếu'}
            </button>
            <button type="button" className="icon-btn txt" disabled={checking} title="Bấm sau khi bạn đã tự so với sách" onClick={() => void seen()}>
              Đã xem bản gốc
            </button>
          </>
        )}
        <button type="button" className="icon-btn txt" aria-expanded={more} onClick={() => setMore(!more)}>
          {more ? 'Thu gọn' : 'Khác…'}
        </button>
        {more && (
          <>
            {book && <CopyBtn text={referenceOf(book)} label="Chép TLTK" />}
            {book && (
              <button type="button" className="icon-btn txt" onClick={() => setEditing(true)}>
                Sửa
              </button>
            )}
            <button type="button" className="icon-btn txt del" onClick={() => setConfirm(true)}>
              Xóa
            </button>
          </>
        )}
      </div>
      {confirm && (
        <ConfirmDialog
          title="Xóa trích dẫn này?"
          text={`“${ex.text.slice(0, 120)}${ex.text.length > 120 ? '…' : ''}”`}
          confirmLabel="Xóa"
          cancelLabel="Giữ lại"
          danger
          onCancel={() => setConfirm(false)}
          onConfirm={() => {
            setConfirm(false)
            void actions.onDelete(ex)
          }}
        />
      )}
    </li>
  )
}

// ---------------- Phần trích dẫn trong trang sách ----------------

/** Số trích dẫn hiện sẵn trong trang sách; nhiều hơn thì sang mục Trích dẫn. */
const FEW = 5

export function BookQuotes({
  book,
  excerpts,
  allTopics,
  actions,
  onTopic,
  onAll,
}: {
  book: Book
  excerpts: Excerpt[]
  allTopics: string[]
  actions: ExcerptActions
  onTopic: (t: string) => void
  /** Mở mục Trích dẫn, chỉ xem cuốn này */
  onAll: () => void
}) {
  const [adding, setAdding] = useState(false)
  const mine = useMemo(
    () => excerpts.filter((e) => e.bookId === book.id).sort((a, b) => pageKey(a.page) - pageKey(b.page) || a.createdAt.localeCompare(b.createdAt)),
    [excerpts, book.id],
  )
  return (
    <section className="book-quotes">
      <div className="section-head">
        <h3>Trích dẫn{mine.length ? ` (${mine.length})` : ''}</h3>
        {!adding && (
          <button className="secondary small-btn" onClick={() => setAdding(true)}>
            + Thêm trích dẫn
          </button>
        )}
      </div>
      {adding && (
        <QuoteForm
          book={book}
          allTopics={allTopics}
          onCancel={() => setAdding(false)}
          onSave={async (e) => {
            await actions.onSave(e)
            setAdding(false)
          }}
        />
      )}
      {mine.length === 0 && !adding && <p className="muted">Chưa có trích dẫn. Ghi lại các đoạn đáng chú ý kèm số trang để dẫn nguồn khi viết bài.</p>}
      {mine.length > 0 && (
        <ul className="quote-list">
          {(mine.length > FEW + 2 ? mine.slice(0, FEW) : mine).map((e) => (
            <QuoteCard key={e.id} ex={e} book={book} allTopics={allTopics} actions={actions} onTopic={onTopic} />
          ))}
        </ul>
      )}
      {mine.length > FEW + 2 && (
        <button type="button" className="secondary quote-all" onClick={onAll}>
          Xem và lọc cả {mine.length} trích dẫn của sách này
        </button>
      )}
      {mine.length > 1 && (
        <div className="quote-export">
          <CopyBtn
            label="Chép tất cả trích dẫn của sách này"
            text={[referenceOf(book), '', ...mine.map((e) => `- ${quoteWithCite(book, e)}${e.note ? `\n  Ghi chú: ${e.note}` : ''}`)].join('\n')}
          />
        </div>
      )}
    </section>
  )
}

// ---------------- Chuyên trang trích dẫn ----------------

export const NO_TOPIC = '-'
type GroupBy = 'book' | 'topic' | 'role' | 'none'
const PAGE = 20
const CHIPS = 10
const STYLE_KEY = 'pochacco-library:cite-style'

export function QuotesPage({
  excerpts,
  books,
  topic,
  onTopic,
  paper,
  onPaper,
  startBook,
  actions,
  onOpenBook,
  onFindInBooks,
}: {
  excerpts: Excerpt[]
  books: Map<string, Book>
  topic: string | null
  onTopic: (t: string | null) => void
  /** Bài viết đang xem (id danh mục tài liệu tham khảo) */
  paper: string | null
  onPaper: (id: string | null) => void
  /** Cuốn đang lọc khi đi từ trang sách sang */
  startBook?: string
  actions: ExcerptActions
  onOpenBook: (b: Book) => void
  onFindInBooks: (text?: string) => void
}) {
  const { cfg, papers } = useQuoteTools()
  const [view, setView] = useState<'list' | 'links'>('list')
  const [q, setQ] = useState('')
  const [group, setGroup] = useState<GroupBy>('book')
  const [bookId, setBookId] = useState(startBook ?? '')
  const [filtering, setFiltering] = useState(false)
  const [allChips, setAllChips] = useState(false)
  const [role, setRole] = useState<ExcerptRole | ''>('')
  const [topic2, setTopic2] = useState<string | null>(null)
  const [problem, setProblem] = useState<Problem['key'] | null>(null)
  const [results, setResults] = useState<Map<string, Checked>>(new Map())
  const [progress, setProgress] = useState<string | null>(null)
  const [msg, setMsg] = useState('')
  const [style, setStyle] = useState<StyleId>(() => {
    const v = localStorage.getItem(STYLE_KEY) as StyleId | null
    return v && v !== 'bibtex' && STYLES.some((s) => s.id === v) ? v : 'vn'
  })
  const topics = useMemo(() => topicCounts(excerpts), [excerpts])
  const allTopics = topics.map((t) => t.topic)
  const cur = papers.find((p) => p.id === paper)
  const usedStyle = cur && cur.style !== 'bibtex' ? cur.style : style

  // Lọc theo bài viết, sách, vai trò và từ khóa; phần liên hệ dùng danh sách này, chưa lọc chủ đề.
  const base = useMemo(() => {
    const fq = foldVi(q.trim())
    return excerpts.filter((e) => {
      if (paper && !e.papers?.includes(paper)) return false
      if (bookId && e.bookId !== bookId) return false
      if (role && e.role !== role) return false
      if (!fq) return true
      const b = books.get(e.bookId)
      return foldVi([e.text, e.note, ...(e.topics ?? []), b?.title, b && inTextCite(b, e)].filter(Boolean).join(' ')).includes(fq)
    })
  }, [excerpts, books, q, paper, bookId, role])
  const inTopic = useMemo(() => {
    const has = (e: Excerpt, t: string) => !!e.topics?.some((x) => sameTopic(x, t))
    return base.filter((e) => (topic === null ? true : topic === NO_TOPIC ? !e.topics?.length : has(e, topic)) && (!topic2 || has(e, topic2)))
  }, [base, topic, topic2])
  const problems = useMemo(() => quoteProblems(inTopic, books, usedStyle), [inTopic, books, usedStyle])
  const active = problems.find((p) => p.key === problem)
  const shown = useMemo(() => {
    const only = active && new Set(active.ids)
    return only ? inTopic.filter((e) => only.has(e.id)) : inTopic
  }, [inTopic, active])

  const bookChoices = useMemo(
    () => [...new Set(excerpts.map((e) => e.bookId))].map((id) => ({ id, title: books.get(id)?.title ?? '(sách đã bị xóa)' })).sort((a, b) => a.title.localeCompare(b.title, 'vi')),
    [excerpts, books],
  )
  const groups = useMemo(() => {
    const title = (e: Excerpt) => books.get(e.bookId)?.title ?? '(sách đã bị xóa)'
    const byPlace = (a: Excerpt, b: Excerpt) => title(a).localeCompare(title(b), 'vi') || a.bookId.localeCompare(b.bookId) || pageKey(a.page) - pageKey(b.page)
    const make = (key: string, name: string, list: Excerpt[], book?: Book): QuoteGroup & { key: string; book?: Book } => ({ key, title: name, list, book })
    if (group === 'none') return [make('all', 'Trích dẫn', [...shown].sort((a, b) => b.createdAt.localeCompare(a.createdAt)))]
    if (group === 'role')
      return [...EXCERPT_ROLES.map((r) => make(r.key, r.label, shown.filter((e) => e.role === r.key).sort(byPlace))), make('-', 'Chưa phân loại', shown.filter((e) => !e.role).sort(byPlace))].filter((g) => g.list.length)
    if (group === 'topic')
      return [
        ...topicCounts(shown).map((t) => make(t.topic, t.topic, shown.filter((e) => e.topics?.some((x) => sameTopic(x, t.topic))).sort(byPlace))),
        make(NO_TOPIC, 'Chưa gắn chủ đề', shown.filter((e) => !e.topics?.length).sort(byPlace)),
      ].filter((g) => g.list.length)
    const m = new Map<string, Excerpt[]>()
    for (const e of [...shown].sort(byPlace)) m.set(e.bookId, [...(m.get(e.bookId) ?? []), e])
    return [...m].map(([id, list]) => make(id, title(list[0]), list, books.get(id)))
  }, [shown, books, group])

  // Danh sách dài thì vẽ dần, để điện thoại không phải dựng hàng trăm thẻ một lúc.
  const [page, setPage] = useState({ of: '', n: PAGE })
  // Theo bộ lọc chứ không theo dữ liệu: sửa hay đối chiếu một thẻ ở xa thì danh sách không bị co lại.
  const filterKey = JSON.stringify([topic, topic2, paper, bookId, role, q, problem, group])
  const limit = page.of === filterKey ? page.n : PAGE
  const total = groups.reduce((n, g) => n + g.list.length, 0)
  const visible = useMemo(() => {
    let left = limit
    return groups.flatMap((g) => {
      if (left <= 0) return []
      const list = g.list.slice(0, left)
      left -= list.length
      return [{ ...g, list, all: g.list.length }]
    })
  }, [groups, limit])
  // Chủ đề đếm theo những gì đang lọc; chủ đề đang chọn luôn hiện.
  const cloud = useMemo(() => topicCounts(base), [base])
  const chips = allChips || cloud.length <= CHIPS + 3 ? cloud : cloud.filter((t, i) => i < CHIPS || (topic !== null && sameTopic(topic, t.topic)))
  const noTopic = base.filter((e) => !e.topics?.length).length
  const nFilters = [paper, bookId, role].filter(Boolean).length

  const label = [cur && `Bài: ${cur.name}`, topic === null ? null : topic === NO_TOPIC ? 'Chưa gắn chủ đề' : `Chủ đề: ${topic}${topic2 ? ` + ${topic2}` : ''}`, bookId && books.get(bookId)?.title, role && roleLabel(role)].filter(Boolean).join(' · ')
  const filtered = !!(topic !== null || topic2 || paper || bookId || role || q.trim() || active)
  const clear = () => {
    onTopic(null)
    onPaper(null)
    setTopic2(null)
    setBookId('')
    setRole('')
    setQ('')
    setProblem(null)
  }
  const pickTopic = (t: string | null) => {
    setTopic2(null)
    onTopic(t)
  }
  const make = () => exportQuotes(label || 'Tất cả trích dẫn', groups, books, { style: usedStyle, ...(cur ? { numbered: cur.numbered, listBooks: cur.books } : {}) })
  const flash = (m: string) => {
    setMsg(m)
    window.setTimeout(() => setMsg((x) => (x === m ? '' : x)), 4000)
  }
  const copyAll = async () => {
    const out = make()
    try {
      if ('ClipboardItem' in window)
        await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([out.html], { type: 'text/html' }), 'text/plain': new Blob([out.text], { type: 'text/plain' }) })])
      else await navigator.clipboard.writeText(out.text)
      flash('Đã chép, dán được vào Word.')
    } catch {
      flash('Trình duyệt không cho chép, bạn dùng nút tải tệp Word.')
    }
  }
  const download = () => {
    const name = label || 'Tất cả trích dẫn'
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob(['\ufeff', wordFile(name, make().html)], { type: 'application/msword;charset=utf-8' }))
    a.download = `trich-dan-${foldVi(name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60)}.doc`
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }

  const todo = shown.filter((e) => !e.check && books.has(e.bookId))
  const checkAll = async () => {
    if (!cfg) return
    const next = new Map(results)
    const good: Excerpt[] = []
    let odd = 0
    let noText = 0
    let failed = 0
    // Xếp theo sách để mỗi bản chữ chỉ mở một lần.
    const list = [...todo].sort((a, b) => a.bookId.localeCompare(b.bookId))
    for (const [i, e] of list.entries()) {
      setProgress(`Đang đối chiếu ${i + 1}/${list.length}…`)
      try {
        const c = await checkOne(cfg, books.get(e.bookId)!, e)
        next.set(e.id, c)
        if (c.pass) good.push({ ...e, check: { by: 'text', at: new Date().toISOString() } })
        else if (c.r === null) noText++
        else odd++
      } catch (err) {
        failed++
        next.set(e.id, { key: checkKey(e), error: (err as Error).message })
      }
    }
    setResults(next)
    let unsaved = ''
    try {
      if (good.length) await actions.onSaveMany(good, `Đối chiếu ${good.length} trích dẫn`)
    } catch (err) {
      unsaved = ` Chưa lưu được kết quả: ${(err as Error).message}`
    }
    setProgress(null)
    setMsg([`${good.length} khớp`, odd && `${odd} cần xem lại`, noText && `${noText} chưa có chữ trong kho để đối chiếu`, failed && `${failed} không đọc được`].filter(Boolean).join(', ') + '.' + unsaved)
  }

  if (excerpts.length === 0)
    return (
      <section className="card quotes-page">
        <h2>Trích dẫn</h2>
        <p>Chưa có trích dẫn nào. Có ba cách ghi, cách nào cũng tự điền số trang khi biết:</p>
        <ul className="quote-start">
          <li>
            <button type="button" className="link" onClick={() => onFindInBooks()}>
              Tìm câu cần trích trong nội dung sách
            </button>
            , rồi bấm “Lưu trích dẫn”.
          </li>
          <li>Mở sách để đọc, hoặc mở bản số hóa của sách giấy, bôi đen một đoạn rồi lưu.</li>
          <li>Mở trang của một cuốn, tới phần “Trích dẫn” và tự gõ.</li>
        </ul>
        <p className="muted">Mỗi trích dẫn gắn được chủ đề và bài viết đang làm, đối chiếu lại với sách, rồi xuất ra Word kèm tài liệu tham khảo.</p>
      </section>
    )

  return (
    <section className="card quotes-page">
      <h2>Trích dẫn</h2>
      <p className="muted">
        {excerpts.length.toLocaleString('vi-VN')} trích dẫn từ {bookChoices.length.toLocaleString('vi-VN')} cuốn sách, {topics.length} chủ đề.{' '}
        <button type="button" className="link" onClick={() => onFindInBooks()}>
          Tìm câu cần trích trong nội dung sách
        </button>
      </p>
      <div className="quote-tabs" role="group" aria-label="Cách xem">
        <button type="button" className={`fmt-pill${view === 'list' ? ' active' : ''}`} aria-pressed={view === 'list'} onClick={() => setView('list')}>
          Danh sách
        </button>
        <button type="button" className={`fmt-pill${view === 'links' ? ' active' : ''}`} aria-pressed={view === 'links'} onClick={() => setView('links')}>
          Liên hệ giữa các trích dẫn
        </button>
      </div>
      <input className="search" type="search" placeholder="Tìm trong nội dung trích dẫn, ghi chú, nhan đề sách…" aria-label="Tìm trong trích dẫn" value={q} onChange={(e) => setQ(e.target.value)} />
      <button type="button" className="secondary small-btn quote-filter-btn" aria-expanded={filtering} onClick={() => setFiltering(!filtering)}>
        Lọc theo sách, bài viết, vai trò{nFilters ? ` (${nFilters})` : ''}
      </button>
      <div className={`quote-filters${filtering ? ' open' : ''}`}>
        <label>
          Bài viết
          <select value={paper ?? ''} onChange={(e) => onPaper(e.target.value || null)}>
            <option value="">Tất cả</option>
            {papers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({excerpts.filter((e) => e.papers?.includes(p.id)).length})
              </option>
            ))}
          </select>
        </label>
        <label>
          Sách
          <select value={bookId} onChange={(e) => setBookId(e.target.value)}>
            <option value="">Tất cả</option>
            {bookChoices.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Dùng làm
          <select value={role} onChange={(e) => setRole(e.target.value as ExcerptRole | '')}>
            <option value="">Tất cả</option>
            {EXCERPT_ROLES.map((r) => (
              <option key={r.key} value={r.key}>
                {r.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {view === 'links' ? (
        <>
          {label && (
            <p className="muted">
              Đang xét: {label}.{' '}
              <button type="button" className="link" onClick={clear}>
                Bỏ lọc
              </button>
            </p>
          )}
          <Suspense fallback={<p className="muted">Đang tính…</p>}>
            <QuoteInsights
              list={base}
              books={books}
              onSearch={onFindInBooks}
              onPick={(f) => {
                onTopic(f.topic)
                setTopic2(f.topic2 ?? null)
                if (f.book) setBookId(f.book)
                setProblem(null)
                setView('list')
                window.scrollTo(0, 0)
              }}
            />
          </Suspense>
        </>
      ) : (
        <>
          <div className="topic-cloud" role="group" aria-label="Chủ đề">
            <button className={`fmt-pill ${topic === null ? 'active' : ''}`} onClick={() => pickTopic(null)}>
              Tất cả <span className="n">{base.length}</span>
            </button>
            {chips.map((t) => (
              <button key={t.topic} className={`fmt-pill ${topic !== null && sameTopic(topic, t.topic) ? 'active' : ''}`} onClick={() => pickTopic(t.topic)}>
                {t.topic} <span className="n">{t.n}</span>
              </button>
            ))}
            {noTopic > 0 && (
              <button className={`fmt-pill ${topic === NO_TOPIC ? 'active' : ''}`} onClick={() => pickTopic(NO_TOPIC)}>
                Chưa gắn chủ đề <span className="n">{noTopic}</span>
              </button>
            )}
            {(allChips || chips.length < cloud.length) && cloud.length > CHIPS + 3 && (
              <button type="button" className="link" aria-expanded={allChips} onClick={() => setAllChips(!allChips)}>
                {allChips ? 'Thu gọn chủ đề' : `Thêm ${cloud.length - chips.length} chủ đề`}
              </button>
            )}
          </div>
          <div className="list-head">
            <p className="muted">
              {label && <b className="current-topic">{label}: </b>}
              {shown.length.toLocaleString('vi-VN')} trích dẫn
              {filtered && (
                <>
                  {' · '}
                  <button type="button" className="link" onClick={clear}>
                    Bỏ lọc
                  </button>
                </>
              )}
            </p>
            <div className="list-controls">
              <label className="sort">
                <span>Xếp theo</span>
                <select value={group} onChange={(e) => setGroup(e.target.value as GroupBy)}>
                  <option value="book">Từng sách</option>
                  <option value="topic">Từng chủ đề</option>
                  <option value="role">Vai trò</option>
                  <option value="none">Mới ghi trước</option>
                </select>
              </label>
            </div>
          </div>
          {problems.length > 0 && (
            <div className="quote-problems">
              <span>Cần xem trước khi đưa vào bài:</span>
              {problems.map((p) => (
                <button type="button" key={p.key} className={`fmt-pill${active?.key === p.key ? ' active' : ''}`} aria-pressed={active?.key === p.key} onClick={() => setProblem(active?.key === p.key ? null : p.key)}>
                  {p.ids.length} {p.label}
                </button>
              ))}
            </div>
          )}
          {shown.length > 0 && (
            <div className="quote-export-bar">
              {!cur && (
                <label className="sort">
                  <span>Kiểu dẫn nguồn</span>
                  <select
                    value={style}
                    onChange={(e) => {
                      setStyle(e.target.value as StyleId)
                      localStorage.setItem(STYLE_KEY, e.target.value)
                    }}
                  >
                    {STYLES.filter((s) => s.id !== 'bibtex').map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <button type="button" className="secondary small-btn" onClick={download}>
                Tải tệp Word
              </button>
              <button type="button" className="secondary small-btn" onClick={() => void copyAll()}>
                Chép tất cả
              </button>
              {todo.length > 0 && cfg && (
                <button type="button" className="secondary small-btn" disabled={!!progress} onClick={() => void checkAll()}>
                  {progress ?? `Đối chiếu ${todo.length} trích dẫn với sách`}
                </button>
              )}
            </div>
          )}
          {msg && (
            <p className="small" role="status">
              {msg}
            </p>
          )}
          {shown.length === 0 && <p className="muted">Không có trích dẫn nào khớp.</p>}
          {visible.map((g) => (
            <div key={g.key} className="quote-group">
              {group !== 'none' && (
                <h3>
                  {g.book ? (
                    <button className="linkish" onClick={() => onOpenBook(g.book!)}>
                      {g.title}
                    </button>
                  ) : (
                    g.title
                  )}{' '}
                  <span className="muted small">({g.all})</span>
                </h3>
              )}
              {g.book && <p className="muted small ref">{referenceOf(g.book)}</p>}
              <ul className="quote-list">
                {g.list.map((e) => (
                  <QuoteCard key={e.id} ex={e} book={books.get(e.bookId)} showBook={group !== 'book'} allTopics={allTopics} actions={actions} onTopic={pickTopic} onOpenBook={onOpenBook} result={results.get(e.id)} />
                ))}
              </ul>
            </div>
          ))}
          {total > limit && (
            <button type="button" className="secondary quote-all" onClick={() => setPage({ of: filterKey, n: limit + PAGE })}>
              Xem thêm {Math.min(PAGE, total - limit)} trích dẫn (còn {total - limit})
            </button>
          )}
        </>
      )}
    </section>
  )
}
