import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { drivePreviewUrl, driveViewUrl } from '../data/drive'
import type { Book, EbookHolding } from '../types/book'
import { recentlyBlocked, setBlocked } from '../data/driveFetch'
import { docKind, driveFileMeta, driveHeaders, driveMediaUrl, readerKind, type DriveMeta } from '../data/configStore'
import { googleToken, useGoogle } from '../data/googleAuth'
import { GoogleSignIn } from './GoogleSignIn'
import type { Excerpt } from '../types/excerpt'
import { openedAtPage, writePlace, type PlaceKind } from '../data/lastPage'
import type { Place } from '../data/reading'
import { QuoteForm, type ExcerptActions } from './Quotes'

const PdfReader = lazy(() => import('./PdfReader'))
const BookReader = lazy(() => import('./BookReader'))
const DocReader = lazy(() => import('./DocReader'))

/**
 * Đọc sách điện tử ngay trong ứng dụng: nhúng trình xem của Google Drive (/preview) toàn màn hình.
 * Kèm ô quy đổi trang in sang trang PDF theo độ lệch trang đã khai báo.
 */
export default function EbookReader({
  book,
  holding,
  onClose,
  driveApiKey,
  googleClientId,
  allTopics = [],
  excerptActions,
  onOpenSettings,
  resume,
  onPlace,
}: {
  book: Book
  holding: EbookHolding
  onClose: () => void
  driveApiKey?: string
  /** Có thì mời đăng nhập Google khi bị chặn tải */
  googleClientId?: string
  allTopics?: string[]
  excerptActions?: ExcerptActions
  onOpenSettings?: () => void
  /** Chỗ đang đọc lấy từ máy khác, nếu mới hơn máy này */
  resume?: Place
  /** Báo chỗ đang đọc khi đóng sách hoặc rời ứng dụng */
  onPlace?: (p: Place) => void
}) {
  // Mở thẳng tới một trang để xem câu trích thì không tính là chỗ đang đọc.
  const [tracked] = useState(() => {
    if (openedAtPage(holding.fileId!)) return false
    if (resume && resume.kind !== 'print' && resume.fileId === holding.fileId) writePlace(resume.kind, resume.fileId!, resume.pos)
    return true
  })
  const place = useRef<Place | null>(null)
  const placeCb = useRef(onPlace)
  placeCb.current = onPlace
  const note = (kind: PlaceKind, pos: string, label: string, percent: number) => {
    if (tracked) place.current = { kind, fileId: holding.fileId, pos, label, percent: Math.round(percent * 1000) / 1000, at: new Date().toISOString() }
  }
  useEffect(() => {
    const report = () => {
      if (place.current) placeCb.current?.(place.current)
      place.current = null
    }
    const onHide = () => document.visibilityState === 'hidden' && report()
    document.addEventListener('visibilitychange', onHide)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      report()
    }
  }, [])

  const hasKey = !!holding.fileId && !!driveApiKey
  const ownReader = holding.format === 'epub' || holding.format === 'mobi'
  // Có khóa API: hỏi Drive tên/kiểu tệp thật rồi chọn trình đọc (định dạng khai báo có thể sai).
  const [mode, setMode] = useState<'detect' | 'pdfjs' | 'book' | 'doc' | 'drive' | 'nokey' | 'error'>(
    hasKey ? 'detect' : ownReader ? 'nokey' : 'drive',
  )
  const [meta, setMeta] = useState<DriveMeta | null>(null)
  const [metaError, setMetaError] = useState<string | null>(null)
  const [quote, setQuote] = useState<Pick<Excerpt, 'text' | 'page' | 'pageSource' | 'note' | 'source'> | null>(null)
  const [savedMsg, setSavedMsg] = useState<string | null>(null)
  const [printPage, setPrintPage] = useState('')
  const [loaded, setLoaded] = useState(false)
  const [slow, setSlow] = useState(false)
  /** Đang xem tạm bằng Drive vì Google chặn tải tệp */
  const [blocked, setBlockedNote] = useState(false)
  const showBlocked = () => {
    setBlockedNote(true)
    setMode('drive')
  }
  const openOwn = () => {
    setBlocked(false)
    setBlockedNote(false)
    setMode(({ pdf: 'pdfjs', book: 'book', doc: 'doc' } as const)[readerKind(meta!)!])
  }
  const signedIn = useGoogle() !== null
  const id = holding.fileId!
  const rk = holding.resourceKey
  const offset = holding.pageOffset ?? 0
  const pdfPage = /^\d+$/.test(printPage) ? Number(printPage) + offset : null

  useEffect(() => {
    if (!hasKey) return
    let cancelled = false
    driveFileMeta(holding.fileId!, driveApiKey!, holding.resourceKey)
      .then((m) => {
        if (cancelled) return
        setMeta(m)
        const k = readerKind(m)
        // EPUB, MOBI thì Drive không xem được, nên vẫn để trình đọc của ứng dụng thử và báo rõ.
        if (k === 'pdf' && recentlyBlocked() && !googleToken()) return showBlocked()
        setMode(k === 'pdf' ? 'pdfjs' : k === 'book' ? 'book' : k === 'doc' ? 'doc' : 'drive')
      })
      .catch((e: Error) => {
        if (cancelled) return
        setMetaError(e.message)
        setMode('error')
      })
    return () => {
      cancelled = true
    }
  }, [hasKey, holding.fileId, holding.resourceKey, driveApiKey])

  const realFormat = meta ? (meta.name.match(/\.([a-z0-9]{2,5})$/i)?.[1] ?? holding.format).toUpperCase() : holding.format.toUpperCase()

  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('.reader-quote') && onClose()
    window.addEventListener('keydown', onKey)
    const t = setTimeout(() => setSlow(true), 8000)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
      clearTimeout(t)
    }
  }, [onClose])

  return (
    <div className="reader" role="dialog" aria-label={`Đọc: ${book.title}`}>
      <header className="reader-bar">
        <button className="reader-close" onClick={onClose} aria-label="Đóng trình đọc">
          ← Đóng
        </button>
        <div className="reader-title">
          <div className="rt-main">{book.title}</div>
          <div className="rt-sub">
            {realFormat}
            {offset ? ` · lệch ${offset} trang so với bản in` : ''}
            {holding.textLayer === 'ocr' ? ' · chữ từ OCR, đối chiếu bản in khi trích dẫn' : ''}
          </div>
        </div>
        {hasKey && meta && readerKind(meta) && (
          <button className="link reader-switch" onClick={() => (mode === 'drive' ? openOwn() : setMode('drive'))}>
            {mode === 'drive' ? 'Xem bằng trình đọc của ứng dụng' : 'Xem bằng Google Drive'}
          </button>
        )}
        {holding.format === 'pdf' && mode === 'drive' && (
          <label className="page-calc" title="Nhập số trang in để biết cần tới trang nào trong tệp PDF">
            Trang in
            <input inputMode="numeric" value={printPage} onChange={(e) => setPrintPage(e.target.value.replace(/\D/g, ''))} placeholder="số" />
            <span>{pdfPage ? `→ trang PDF ${pdfPage}` : offset ? `(+${offset})` : ''}</span>
          </label>
        )}
        <a className="reader-open" href={driveViewUrl(id, rk)} target="_blank" rel="noopener noreferrer">
          Mở trong tab mới
        </a>
      </header>

      {blocked && mode === 'drive' && (
        <p className="reader-note reader-blocked" role="status">
          Google đang tạm chặn tải tệp từ mạng này vì có quá nhiều lượt tải, nên sách mở bằng trình xem Google Drive. Tệp không hỏng; thường tự hết sau một thời gian.{' '}
          {googleClientId && !signedIn && (
            <>
              <GoogleSignIn clientId={googleClientId} className="link" label="Đăng nhập Google để đọc bằng tài khoản của bạn" onDone={openOwn} />{' '}
              hoặc{' '}
            </>
          )}
          <button type="button" className="link" onClick={openOwn}>
            {googleClientId && !signedIn ? 'thử lại trình đọc của ứng dụng' : 'Thử lại trình đọc của ứng dụng'}
          </button>
        </p>
      )}
      {mode === 'detect' ? (
        <div className="reader-frame pdfjs">
          <div className="reader-loading">Đang kiểm tra tệp trên Google Drive…</div>
        </div>
      ) : mode === 'error' ? (
        <div className="reader-frame pdfjs">
          <div className="pdf-error">
            <p>{metaError}</p>
            <button onClick={() => setMode('drive')}>Thử xem bằng Google Drive</button>
          </div>
        </div>
      ) : mode === 'nokey' ? (
        <div className="reader-frame pdfjs">
          <div className="pdf-error">
            <p>
              Google Drive không xem trước được {holding.format === 'mobi' ? 'MOBI, AZW, AZW3, PRC' : 'EPUB'}. Thêm khóa Google Drive API ở{' '}
              {onOpenSettings ? (
                <button className="link" onClick={onOpenSettings}>
                  Cài đặt
                </button>
              ) : (
                'Cài đặt'
              )}{' '}
              để đọc ngay trong ứng dụng.
            </p>
            <button className="secondary" onClick={() => setMode('drive')}>
              Vẫn thử xem bằng Google Drive
            </button>
          </div>
        </div>
      ) : mode === 'book' && driveApiKey && meta ? (
        <div className="reader-frame pdfjs">
          <Suspense fallback={<div className="reader-loading">Đang tải trình đọc sách…</div>}>
            <BookReader
              url={driveMediaUrl(id, driveApiKey)}
              headers={driveHeaders(id, rk)}
              fileId={id}
              fileName={meta.name}
              onPlace={(cfi, f) => note('book', cfi, `${Math.round(f * 100)}%`, f)}
              onQuote={
                excerptActions
                  ? (text, where) =>
                      setQuote({
                        text,
                        ...(where.page ? { page: where.page, pageSource: 'print' as const } : {}),
                        ...(where.chapter ? { note: `Chương/mục: ${where.chapter}` } : {}),
                      })
                  : undefined
              }
            />
          </Suspense>
        </div>
      ) : mode === 'doc' && driveApiKey && meta && docKind(meta) ? (
        <div className="reader-frame pdfjs">
          <Suspense fallback={<div className="reader-loading">Đang tải trình đọc văn bản…</div>}>
            <DocReader
              fileId={id}
              kind={docKind(meta)!}
              onPlace={(pos, f) => note('doc', pos, `${Math.round(f * 100)}%`, f)}
              apiKey={driveApiKey}
              headers={driveHeaders(id, rk)}
              onQuote={
                excerptActions
                  ? (text, where) => setQuote({ text, ...(where.chapter ? { note: `Chương/mục: ${where.chapter}` } : {}) })
                  : undefined
              }
            />
          </Suspense>
        </div>
      ) : mode === 'pdfjs' && driveApiKey ? (
        <div className="reader-frame pdfjs">
          <Suspense fallback={<div className="reader-loading">Đang tải trình đọc PDF…</div>}>
            <PdfReader
              url={driveMediaUrl(id, driveApiKey)}
              headers={driveHeaders(id, rk)}
              fileId={id}
              bytes={meta?.size}
              offset={offset}
              onFallback={() => setMode('drive')}
              onBlocked={showBlocked}
              onPlace={(p, total) =>
                note('pdf', String(p), holding.pageOffset !== undefined && p > offset ? `trang ${p - offset}` : `trang ${p}/${total} của tệp`, p / total)
              }
              onQuote={
                excerptActions
                  ? (text, pdfPage) =>
                      setQuote(
                        holding.pageOffset !== undefined
                          ? { text, page: String(pdfPage - offset), pageSource: 'print', source: { fileId: id, pdf: pdfPage } }
                          : { text, page: String(pdfPage), pageSource: 'ebook', source: { fileId: id, pdf: pdfPage } },
                      )
                  : undefined
              }
            />
          </Suspense>
        </div>
      ) : (
      <div className="reader-frame">
        {!loaded && <div className="reader-loading">Đang mở sách từ Google Drive...</div>}
        <iframe
          src={drivePreviewUrl(id, rk)}
          title={book.title}
          allow="autoplay; fullscreen"
          allowFullScreen
          onLoad={() => setLoaded(true)}
        />
      </div>
      )}

      {mode === 'drive' && !driveApiKey && holding.format === 'pdf' && loaded && (
        <div className="reader-help">
          Drive báo <b>“Tệp này quá lớn không thể xem trước”</b>? Thêm khóa Google Drive API ở{' '}
          {onOpenSettings ? (
            <button className="link" onClick={onOpenSettings}>
              Cài đặt
            </button>
          ) : (
            'Cài đặt'
          )}{' '}
          để dùng trình đọc PDF riêng của ứng dụng: mở được tệp lớn, tải dần từng trang, bôi đen chữ để trích dẫn.
        </div>
      )}

      {mode === 'drive' && !driveApiKey && holding.format === 'other' && loaded && (
        <div className="reader-help">
          Muốn bôi đen để trích dẫn từ Google Docs hoặc tệp Word (.docx)? Thêm khóa Google Drive API ở{' '}
          {onOpenSettings ? (
            <button className="link" onClick={onOpenSettings}>
              Cài đặt
            </button>
          ) : (
            'Cài đặt'
          )}{' '}
          để dùng trình đọc văn bản của ứng dụng: có mục lục theo tiêu đề, chỉnh cỡ chữ, nhớ chỗ đang đọc.
        </div>
      )}

      {savedMsg && <div className="reader-toast">{savedMsg}</div>}

      {quote && excerptActions && (
        <div className="dialog-backdrop reader-quote" onMouseDown={(e) => e.target === e.currentTarget && setQuote(null)}>
          <div className="dialog wide" role="dialog" aria-label="Ghi trích dẫn">
            <h3>Ghi trích dẫn</h3>
            <QuoteForm
              book={book}
              allTopics={allTopics}
              prefill={quote}
              onCancel={() => setQuote(null)}
              onSave={async (ex) => {
                await excerptActions.onSave(ex)
                setQuote(null)
                window.getSelection()?.removeAllRanges()
                document.querySelectorAll('iframe').forEach((f) => {
                  try {
                    f.contentWindow?.getSelection()?.removeAllRanges()
                  } catch {
                    /* khung khác nguồn */
                  }
                })
                setSavedMsg('Đã lưu trích dẫn')
                setTimeout(() => setSavedMsg(null), 2200)
              }}
            />
          </div>
        </div>
      )}

      {slow && mode === 'drive' && (
        <div className="reader-help">
          Không thấy nội dung hoặc Drive báo cần quyền truy cập? Trình xem nhúng chỉ chạy ổn định khi tệp được chia sẻ ở chế
          độ <b>"Bất kỳ ai có đường liên kết"</b> (quyền Người xem). Đổi trong Google Drive: chuột phải vào tệp, chọn Chia
          sẻ. Link chỉ nằm trong repo dữ liệu riêng tư của anh nên người ngoài không biết đến. Nếu không muốn đổi, bấm "Mở
          trong tab mới".
          <button className="link" onClick={() => setSlow(false)}>
            Ẩn
          </button>
        </div>
      )}
    </div>
  )
}
