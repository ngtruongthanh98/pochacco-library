import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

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
