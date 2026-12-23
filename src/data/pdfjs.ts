import { getDocument, GlobalWorkerOptions, PDFDataRangeTransport } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { driveFetch } from './driveFetch'

GlobalWorkerOptions.workerSrc = workerUrl

// Tài nguyên PDF.js chép sẵn khi build (xem vite.config.ts). Thiếu wasmUrl thì ảnh JPEG 2000/JBIG2
// trong sách scan không giải mã được và trang hiện trắng.
const PDFJS = `${import.meta.env.BASE_URL}pdfjs/`
export const PDFJS_OPTS = {
  wasmUrl: `${PDFJS}wasm/`,
  cMapUrl: `${PDFJS}cmaps/`,
  cMapPacked: true,
  standardFontDataUrl: `${PDFJS}standard_fonts/`,
  iccUrl: `${PDFJS}iccs/`,
}

/** Mở PDF, chỉ tải những đoạn cần tới. */
export const openPdf = (url: string, httpHeaders?: Record<string, string>) =>
  getDocument({ url, httpHeaders, rangeChunkSize: 1024 * 1024, disableAutoFetch: true, disableStream: true, ...PDFJS_OPTS })

/**
 * Mở PDF khi đã đăng nhập Google: mỗi đoạn tải qua driveFetch, nên mã hết hạn giữa chừng (sau một giờ)
 * thì các trang sau tự chuyển sang khóa API thay vì trắng trang. `size` là dung lượng tệp.
 */
export function openPdfByAccount(url: string, size: number, headers: Record<string, string> = {}, onFail?: (e: Error) => void) {
  let dead = false
  class Ranges extends PDFDataRangeTransport {
    override requestDataRange(begin: number, end: number) {
      const get = async (left: number): Promise<void> => {
        if (dead) return
        try {
          const res = await driveFetch(url, { headers: { ...headers, Range: `bytes=${begin}-${end - 1}` }, cache: 'no-store' })
          if (res.status !== 206) throw new Error(`Google Drive không trả về đúng đoạn cần đọc (HTTP ${res.status}).`)
          const data = new Uint8Array(await res.arrayBuffer())
          if (!dead) this.onDataRange(begin, data)
        } catch (e) {
          if (dead) return
          if (left > 0 && (e as Error).name !== 'DriveBlocked') {
            await new Promise((ok) => setTimeout(ok, 1500))
            return get(left - 1)
          }
          onFail?.(e as Error)
        }
      }
      void get(2)
    }
    override abort() {
      dead = true
    }
  }
  return getDocument({ range: new Ranges(size, null), rangeChunkSize: 1024 * 1024, disableAutoFetch: true, disableStream: true, ...PDFJS_OPTS })
}
