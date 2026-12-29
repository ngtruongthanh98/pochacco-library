import { createHash } from 'node:crypto'
import { createReadStream, readdirSync, statSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import react from '@vitejs/plugin-react'
import { type Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

const BASE = '/pochacco-library/'

/**
 * Tài nguyên PDF.js cần tải lúc chạy: bộ giải mã ảnh JPEG 2000/JBIG2 (wasm, thiếu thì trang sách scan bị trắng),
 * bảng mã CMap cho phông CJK, phông chuẩn khi PDF không nhúng phông, và hồ sơ màu ICC.
 * Phục vụ tại <base>pdfjs/<thư mục>/ cả khi chạy dev lẫn khi build.
 */
const PDFJS_DIRS = ['wasm', 'cmaps', 'standard_fonts', 'iccs']
const pdfjsRoot = join(import.meta.dirname, 'node_modules/pdfjs-dist')
const pdfjsAssets = (): Plugin => ({
  name: 'pdfjs-assets',
  configureServer(server) {
    server.middlewares.use(`${BASE}pdfjs/`, (req, res, next) => {
      const [dir, file] = decodeURIComponent((req.url ?? '').split('?')[0]).replace(/^\//, '').split('/')
      if (!PDFJS_DIRS.includes(dir) || !file || file.includes('..')) return next()
      const path = join(pdfjsRoot, dir, file)
      try {
        if (!statSync(path).isFile()) return next()
      } catch {
        return next()
      }
      if (file.endsWith('.wasm')) res.setHeader('Content-Type', 'application/wasm')
      createReadStream(path).pipe(res)
    })
  },
  async generateBundle() {
    for (const dir of PDFJS_DIRS)
      for (const file of readdirSync(join(pdfjsRoot, dir))) {
        if (file.startsWith('LICENSE')) continue
        this.emitFile({ type: 'asset', fileName: `pdfjs/${dir}/${file}`, source: await readFile(join(pdfjsRoot, dir, file)) })
      }
  },
})

/** Bộ đọc chữ trên ảnh (Tesseract) và dữ liệu tiếng Việt, phục vụ tại <base>ocr/; chỉ tải khi thêm ảnh trang sách. */
const OCR_FILES: Record<string, string> = {
  'worker.min.js': 'tesseract.js/dist/worker.min.js',
  'vie.traineddata.gz': '@tesseract.js-data/vie/4.0.0_best_int/vie.traineddata.gz',
  ...Object.fromEntries(['', '-simd', '-relaxedsimd'].map((x) => [`tesseract-core${x}-lstm.wasm.js`, `tesseract.js-core/tesseract-core${x}-lstm.wasm.js`])),
}
const ocrAssets = (): Plugin => ({
  name: 'ocr-assets',
  configureServer(server) {
    server.middlewares.use(`${BASE}ocr/`, (req, res, next) => {
      const from = OCR_FILES[(req.url ?? '').split('?')[0].replace(/^\//, '')]
      if (!from) return next()
      if (from.endsWith('.js')) res.setHeader('Content-Type', 'text/javascript')
      createReadStream(join(import.meta.dirname, 'node_modules', from)).pipe(res)
    })
  },
  async generateBundle() {
    for (const [name, from] of Object.entries(OCR_FILES))
      this.emitFile({ type: 'asset', fileName: `ocr/${name}`, source: await readFile(join(import.meta.dirname, 'node_modules', from)) })
  },
})

/**
 * Tạo sw.js kèm danh sách tệp của đúng bản build này: vỏ ứng dụng, trang Kiểm tra khi mua và bộ đọc mã vạch.
 * Các trang khác và mục Học Phật không được giữ sẵn, vẫn tải từ mạng như trước.
 */
const OFFLINE_ENTRIES = ['src/components/BuyCheck.tsx', '@zxing/browser', '@zxing/library']
const OFFLINE_PUBLIC = ['library-nav.js', 'library-nav.css', 'manifest.webmanifest', 'favicon-48.png', 'icon-192.png', 'assets/wordmark.webp', 'assets/anim-read.webp', 'assets/anim-walk.webp', 'assets/cover/']
const offlineShell = (): Plugin => ({
  name: 'offline-shell',
  apply: 'build',
  async generateBundle(_, bundle) {
    const files = new Set<string>()
    const add = (name: string) => {
      const c = bundle[name]
      if (!c || files.has(name)) return
      files.add(name)
      if (c.type !== 'chunk') return
      c.imports.forEach(add)
      c.viteMetadata?.importedCss.forEach((x) => files.add(x))
    }
    for (const c of Object.values(bundle))
      if (c.type === 'chunk' && (c.isEntry || OFFLINE_ENTRIES.some((e) => c.facadeModuleId?.includes(e)))) add(c.fileName)
    const root = join(import.meta.dirname, 'public')
    for (const p of OFFLINE_PUBLIC)
      if (p.endsWith('/')) readdirSync(join(root, p)).forEach((f) => files.add(p + f))
      else files.add(p)
    const hash = createHash('sha256')
    for (const f of [...files].sort()) hash.update(f).update(f in bundle ? '' : await readFile(join(root, f)))
    hash.update(await readFile(join(import.meta.dirname, 'index.html'))).update(CSP)
    const source = (await readFile(join(import.meta.dirname, 'src/sw.js'), 'utf8'))
      .replace('__VERSION__', hash.digest('hex').slice(0, 12))
      .replace('[/* __FILES__ */]', JSON.stringify([...files].sort()))
    this.emitFile({ type: 'asset', fileName: 'sw.js', source })
  },
})

/**
 * Chính sách nội dung (CSP), chèn vào index.html lúc build vì GitHub Pages không cho đặt header.
 * Quan trọng nhất là script-src: sách EPUB có thể chứa mã, và khung đọc sách chạy cùng quyền với trang,
 * nên thiếu dòng này thì mã trong sách đọc được token GitHub. Khung blob: và srcdoc thừa hưởng chính sách này.
 * Gọi dịch vụ mới thì thêm địa chỉ của nó vào connect-src.
 */
export const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval' https://accounts.google.com/gsi/client",
  "style-src 'self' 'unsafe-inline' blob: https://accounts.google.com/gsi/style",
  "img-src 'self' blob: data: https:",
  "font-src 'self' blob: data:",
  "media-src 'self' blob: https://*.googleapis.com https://*.googleusercontent.com",
  "connect-src 'self' blob: data: https://api.github.com https://*.googleapis.com https://*.googleusercontent.com https://accounts.google.com https://openlibrary.org https://www.wikidata.org https://query.wikidata.org https://*.wikipedia.org",
  "frame-src 'self' blob: https://drive.google.com https://accounts.google.com",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ')
const contentPolicy = (): Plugin => ({
  name: 'content-policy',
  apply: 'build',
  transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' }],
})

// GitHub Pages phục vụ tại https://<user>.github.io/pochacco-library/
export default defineConfig({
  base: BASE,
  plugins: [react(), pdfjsAssets(), ocrAssets(), offlineShell(), contentPolicy()],
  test: { include: ['src/tests/**/*.test.ts'] },
})
