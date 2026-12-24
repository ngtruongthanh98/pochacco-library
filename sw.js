// Service worker: giữ vỏ ứng dụng trên máy để mở được khi mất mạng hoặc mạng yếu.
// Vite điền mã phiên bản và danh sách tệp lúc build (xem offlineShell trong vite.config.ts).
const CACHE = 'pochacco-shell-a028fb546e17'
const FILES = ["assets/BuyCheck-B9c7WOe9.js","assets/anim-read.webp","assets/anim-walk.webp","assets/book-CZ3MUmzP.js","assets/configStore-C-RpNttN.js","assets/cover/done.webp","assets/cover/icon-ebook.webp","assets/cover/icon-lost.webp","assets/cover/icon-needs-edit.webp","assets/cover/icon-none.webp","assets/cover/icon-owned.webp","assets/cover/icon-print.webp","assets/cover/icon-rare.webp","assets/cover/icon-reference.webp","assets/cover/icon-searching.webp","assets/cover/icon-thesis.webp","assets/cover/icon-translation.webp","assets/cover/icon-want.webp","assets/cover/lent.webp","assets/cover/missing-info.webp","assets/cover/not-added.webp","assets/cover/not-found.webp","assets/cover/not-started.webp","assets/cover/overdue.webp","assets/cover/reading.webp","assets/cover/unread.webp","assets/cover/wishlist.webp","assets/esm-BW-UYIjR.js","assets/esm-CGGUyKQz.js","assets/githubStore-CdnVv3h4.js","assets/index-ttxdX_ze.css","assets/index-vQ_Mayz7.js","assets/jsx-runtime-BB9-612F.js","assets/normalizeVi-sDMFpSlY.js","assets/pdfText-C4iOrPTP.js","assets/printCopies-CitXosy7.js","assets/quoteInsights-BYKmpulT.js","assets/react-BWPDF9mI.js","assets/rolldown-runtime-BCiCTKAo.js","assets/textId-CCg2OHyq.js","assets/textSearch-DTEV2RHC.js","assets/themes-B11cYLKz.js","assets/wordmark.webp","favicon-48.png","icon-192.png","library-nav.css","library-nav.js","manifest.webmanifest"]
const BASE = new URL('./', self.location.href)
const KEPT = new Set(FILES.map((f) => new URL(f, BASE).href))
const WAIT = 4000

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(['./', ...FILES].map((f) => new Request(new URL(f, BASE), { cache: 'reload' })))),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('pochacco-shell-') && k !== CACHE).map((k) => caches.delete(k)))),
  )
})

/** Hỏi mạng trước, quá lâu hoặc hỏng thì dùng bản trên máy: có mạng là luôn thấy bản mới. */
const networkFirst = async (request, key) => {
  const saved = await caches.open(CACHE).then((c) => c.match(key))
  if (!saved) return fetch(request)
  const net = fetch(request)
  net.catch(() => undefined)
  try {
    const res = await Promise.race([net, new Promise((_, no) => setTimeout(() => no(new Error('chậm')), WAIT))])
    return res.ok || res.status === 304 ? res : saved
  } catch {
    return saved
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  url.hash = ''
  if (request.mode === 'navigate') {
    if (url.origin === BASE.origin && (url.pathname === BASE.pathname || url.pathname === `${BASE.pathname}index.html`))
      event.respondWith(networkFirst(request, BASE.href))
    return
  }
  if (!KEPT.has(url.href)) return
  // Tệp trong assets/ có mã băm trong tên nên không bao giờ đổi nội dung.
  if (/\/assets\/[^/]+-[\w-]{8}\.(js|css)$/.test(url.pathname))
    event.respondWith(caches.open(CACHE).then((c) => c.match(url.href)).then((r) => r ?? fetch(request)))
  else event.respondWith(networkFirst(request, url.href))
})
