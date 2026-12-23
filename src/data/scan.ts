// Bản số hóa sách giấy: scans/<mã sách>/index.json của repo dữ liệu giữ thông tin và chữ từng trang;
// ảnh chụp nằm ở scans/<mã sách>/<mã ảnh>.jpg của repo ảnh, vì ảnh nặng hơn chữ rất nhiều.
// Thứ tự trang và tệp chữ dựng ra phải khớp tools/so_hoa.py của repo dữ liệu.
import { gzipSync, strToU8 } from 'fflate'
import { API, headers, loadCoverUrl, utf8ToB64, type StoreConfig } from './githubStore'
import { PAGE_BREAK, type BookText } from './pdfText'

export const SCAN_KINDS = [
  { key: 'cover', label: 'Bìa trước' },
  { key: 'flap', label: 'Tay gấp bìa' },
  { key: 'front', label: 'Phần đầu, không số' },
  { key: 'page', label: 'Trang có số' },
  { key: 'end', label: 'Phần cuối, không số' },
  { key: 'back', label: 'Bìa sau' },
] as const
export type ScanKind = (typeof SCAN_KINDS)[number]['key']
export const kindLabel = (k: ScanKind) => SCAN_KINDS.find((x) => x.key === k)!.label

export type ScanPage = {
  /** 12 ký tự đầu của SHA-1 tệp ảnh gốc: chụp hay chọn trùng một ảnh thì nhận ra ngay */
  id: string
  img: string
  kind: ScanKind
  /** Số in trên trang: 53, iv */
  label?: string
  /** Trang giữa sách không in số: đứng ngay sau trang này */
  after?: string
  seq?: number
  title?: string
  head?: string
  /** Chưa có trường này: chưa đọc. Rỗng: trang trắng. */
  text?: string
  by?: 'claude' | 'ocr' | 'manual'
  checked?: boolean
  note?: string
  /** Lần sửa gần nhất, để gộp khi hai máy cùng sửa */
  at: string
  gone?: boolean
}
type ScanFile = { v: 1; pages: ScanPage[] }

// ---------- Vị trí ----------

const ROMAN = /^m{0,3}(cm|cd|d?c{0,3})(xc|xl|l?x{0,3})(ix|iv|v?i{0,3})$/
const DIGIT: Record<string, number> = { i: 1, v: 5, x: 10, l: 50, c: 100, d: 500, m: 1000 }
export const romanToInt = (s: string) => {
  const t = s.toLowerCase()
  if (!t || !ROMAN.test(t)) return 0
  return [...t].reduce((n, c, i) => n + ((DIGIT[t[i + 1]] ?? 0) > DIGIT[c] ? -DIGIT[c] : DIGIT[c]), 0)
}
export const toRoman = (n: number) => {
  let out = ''
  for (const [v, s] of [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']] as const)
    while (n >= v) {
      out += s
      n -= v
    }
  return out
}
/** [phần, số]: các trang số La Mã (lời nói đầu) đứng trước trang số thường. Không phải số trang thì null. */
export const labelPlace = (label?: string): [0 | 1, number] | null => {
  const s = (label ?? '').trim()
  if (/^\d+$/.test(s)) return [1, Number(s)]
  const r = romanToInt(s)
  return r ? [0, r] : null
}
export const nextLabel = (label: string, step = 1) => {
  const p = labelPlace(label)
  if (!p || p[1] + step < 1) return ''
  return p[0] ? String(p[1] + step) : toRoman(p[1] + step)
}

const ORDER = new Map<ScanKind, number>(SCAN_KINDS.map((k, i) => [k.key, i]))
const sortKey = (p: ScanPage): number[] => {
  let place: [number, number] = [0, 0]
  if (p.kind === 'page') {
    const a = labelPlace(p.label)
    const b = labelPlace(p.after)
    place = a ?? (b ? [b[0], b[1] + 0.5] : [2, 0])
  }
  return [ORDER.get(p.kind) ?? 3, ...place, p.seq ?? 0]
}
/** Các trang còn giữ, theo đúng thứ tự trong sách. Trang chưa rõ số nằm cuối phần trang có số. */
export const inOrder = (pages: ScanPage[]) =>
  pages
    .filter((p) => !p.gone)
    .map((p) => [sortKey(p), p] as const)
    .sort(([a, x], [b, y]) => {
      for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]
      return x.id < y.id ? -1 : x.id > y.id ? 1 : 0
    })
    .map(([, p]) => p)

export const pageName = (p: ScanPage) =>
  p.kind === 'page' ? (p.label ? `Trang ${p.label}` : p.after ? `Sau trang ${p.after}` : 'Chưa rõ số trang') : (p.title ?? kindLabel(p.kind))

export type Gap = { from: string; to: string; count: number }
/** Khoảng trang thiếu ngay trước mỗi trang (theo id), và khoảng còn thiếu tới cuối sách nếu biết tổng số trang. */
export function findGaps(ordered: ScanPage[], total?: number): { before: Map<string, Gap>; tail: Gap | null; missing: number } {
  const before = new Map<string, Gap>()
  const last = [0, 0]
  let missing = 0
  const gap = (part: 0 | 1, from: number, to: number): Gap => {
    missing += to - from + 1
    return { from: part ? String(from) : toRoman(from), to: part ? String(to) : toRoman(to), count: to - from + 1 }
  }
  for (const p of ordered) {
    const at = p.kind === 'page' ? labelPlace(p.label) : null
    if (!at) continue
    if (at[1] > last[at[0]] + 1) before.set(p.id, gap(at[0], last[at[0]] + 1, at[1] - 1))
    last[at[0]] = Math.max(last[at[0]], at[1])
  }
  const tail = total && last[1] > 0 && total > last[1] ? gap(1, last[1] + 1, total) : null
  return { before, tail, missing }
}
export const gapText = (g: Gap) => (g.count === 1 ? `thiếu trang ${g.from}` : `thiếu ${g.from}–${g.to}`)

/** Số trang bị chụp hơn một lần. */
export const repeated = (ordered: ScanPage[]) => {
  const n = new Map<string, number>()
  for (const p of ordered) if (p.kind === 'page' && p.label) n.set(p.label.toLowerCase(), (n.get(p.label.toLowerCase()) ?? 0) + 1)
  return new Set([...n].filter(([, c]) => c > 1).map(([l]) => l))
}

// ---------- Chữ để tìm ----------

// Giữa hai trang không liền nhau chèn một dãy dấu dài, để cụm từ cuối trang này không bị ghép với đầu trang kia.
const BREAK = '\n. . . . . . . . . .\n'
export function scanText(pages: ScanPage[]): BookText & { labels: string[] } {
  const list = inOrder(pages)
  const place = (p?: ScanPage) => (p?.kind === 'page' ? labelPlace(p.label) : null)
  return {
    v: 1,
    pages: list.map((p, i) => [i + 1, place(p)?.[0] === 1 ? place(p)![1] : 0]),
    text: list
      .map((p, i) => {
        const a = place(p)
        const b = place(list[i + 1])
        const joined = i + 1 === list.length || (a && b && a[0] === b[0] && b[1] - a[1] === 1)
        return (p.text ?? '') + (joined ? '' : BREAK)
      })
      .join(PAGE_BREAK),
    labels: list.map((p) => p.label ?? ''),
  }
}
export const scanTextId = (bookId: string) => `scan-${bookId}`

export const exportText = (title: string, pages: ScanPage[]) =>
  `${title}\n\n${inOrder(pages)
    .map((p) => `[${pageName(p)}]\n${p.text ?? '(chưa đọc chữ)'}`)
    .join('\n\n')}\n`

// ---------- Kho ----------

/** Gộp theo từng trang: bên nào sửa sau thì lấy bên đó. */
export function mergePages(theirs: ScanPage[], mine: ScanPage[]): ScanPage[] {
  const out = new Map(theirs.map((p) => [p.id, p]))
  for (const p of mine) {
    const old = out.get(p.id)
    if (!old || p.at >= old.at) out.set(p.id, p)
  }
  return [...out.values()]
}

const repo = (cfg: StoreConfig) => `${API}/repos/${cfg.owner}/${cfg.repo}`
export const photoRepoOf = (cfg: StoreConfig) => cfg.photoRepo || `${cfg.repo.replace(/-data$/, '')}-photos`
/** Cùng tài khoản, nhưng trỏ vào repo ảnh. */
const photosOf = (cfg: StoreConfig): StoreConfig => ({ ...cfg, repo: photoRepoOf(cfg), branch: 'main' })
const noAccess = (name: string) =>
  `Token của app chưa có quyền ghi vào kho ${name}. Vào GitHub, mục Settings > Developer settings > Personal access tokens, mở đúng token đang dùng, thêm kho này với quyền Contents: Read and write.`

const call = async <T>(cfg: StoreConfig, path: string, init?: { method: string; body: unknown }): Promise<T> => {
  const res = await fetch(`${repo(cfg)}/${path}`, {
    headers: { ...headers(cfg), ...(init ? { 'Content-Type': 'application/json' } : {}) },
    cache: 'no-store',
    ...(init ? { method: init.method, body: JSON.stringify(init.body) } : {}),
  })
  if (!res.ok) throw Object.assign(new Error(res.status === 403 || res.status === 404 ? noAccess(cfg.repo) : `Không lưu được bản số hóa (HTTP ${res.status}).`), { status: res.status })
  return (await res.json()) as T
}

/** Token có thấy kho ảnh không; trả câu hướng dẫn nếu không. Lỗi mạng thì bỏ qua, lúc lưu sẽ báo. */
export const photoRepoProblem = async (cfg: StoreConfig): Promise<string | null> => {
  const res = await fetch(repo(photosOf(cfg)), { headers: headers(cfg), cache: 'no-store' }).catch(() => null)
  return res && (res.status === 404 || res.status === 403) ? noAccess(photoRepoOf(cfg)) : null
}

/** Ảnh một trang. Các cuốn số hóa trước khi tách kho có ảnh nằm ở repo dữ liệu. */
export const loadPhotoUrl = (cfg: StoreConfig, bookId: string, img: string) => {
  const path = `scans/${bookId}/${img}`
  return loadCoverUrl(photosOf(cfg), path).catch(() => loadCoverUrl(cfg, path))
}

type TreeFile = { path: string; mode: '100644'; type: 'blob'; sha: string | null }
const treeFile = (path: string, sha: string | null): TreeFile => ({ path, mode: '100644', type: 'blob', sha })
const putBlob = async (cfg: StoreConfig, content: string) => (await call<{ sha: string }>(cfg, 'git/blobs', { method: 'POST', body: { content, encoding: 'base64' } })).sha

/** Ghi nhiều tệp trong một commit. Có người ghi chen vào thì gọi lại `build` trên bản mới nhất rồi thử tiếp. */
async function commitTree<T>(cfg: StoreConfig, message: string, build: (head: string) => Promise<{ files: TreeFile[]; result: T }>): Promise<T> {
  const branch = cfg.branch ?? 'main'
  for (let attempt = 0; ; attempt++) {
    const head = (await call<{ object: { sha: string } }>(cfg, `git/ref/heads/${branch}`)).object.sha
    const base = (await call<{ tree: { sha: string } }>(cfg, `git/commits/${head}`)).tree.sha
    const { files, result } = await build(head)
    if (!files.length) return result
    const tree = await call<{ sha: string }>(cfg, 'git/trees', { method: 'POST', body: { base_tree: base, tree: files } })
    const commit = await call<{ sha: string }>(cfg, 'git/commits', { method: 'POST', body: { message, tree: tree.sha, parents: [head] } })
    try {
      await call(cfg, `git/refs/heads/${branch}`, { method: 'PATCH', body: { sha: commit.sha, force: false } })
      return result
    } catch (e) {
      const s = (e as { status?: number }).status
      if ((s !== 422 && s !== 409) || attempt >= 4) throw e
      await new Promise((ok) => setTimeout(ok, 400 * (attempt + 1)))
    }
  }
}

let known: { cfg: StoreConfig; ids: Promise<Set<string>> } | null = null
/** Mã các cuốn đã có bản số hóa; hỏi một lần mỗi phiên. */
export const scannedBooks = (cfg: StoreConfig): Promise<Set<string>> => {
  if (known?.cfg !== cfg) {
    const ids = fetch(`${repo(cfg)}/contents/scans?ref=${cfg.branch ?? 'main'}`, { headers: headers(cfg), cache: 'no-store' }).then(async (r) => {
      if (r.status === 404) return new Set<string>()
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      return new Set(((await r.json()) as { name: string; type: string }[]).filter((x) => x.type === 'dir').map((x) => x.name))
    })
    ids.catch(() => (known = null))
    known = { cfg, ids }
  }
  return known.ids
}

const readIndex = async (cfg: StoreConfig, bookId: string, ref: string): Promise<ScanPage[]> => {
  const res = await fetch(`${repo(cfg)}/contents/scans/${bookId}/index.json?ref=${ref}`, { headers: headers(cfg, 'application/vnd.github.raw+json'), cache: 'no-store' })
  if (res.status === 404) return []
  if (!res.ok) throw new Error(`Không đọc được bản số hóa (HTTP ${res.status})`)
  const f = (await res.json()) as ScanFile
  return Array.isArray(f.pages) ? f.pages : []
}
export const loadScan = (cfg: StoreConfig, bookId: string) => readIndex(cfg, bookId, cfg.branch ?? 'main')

const toB64 = (bytes: Uint8Array) => {
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}

/** Các ảnh của cuốn này đang có trong một repo. */
const photosIn = async (cfg: StoreConfig, bookId: string, ref: string): Promise<Set<string>> => {
  const res = await fetch(`${repo(cfg)}/contents/scans/${bookId}?ref=${ref}`, { headers: headers(cfg), cache: 'no-store' })
  if (!res.ok) return new Set()
  return new Set(((await res.json()) as { name: string }[]).map((x) => x.name))
}

/**
 * Ghi các trang vừa đổi. Ảnh mới vào kho ảnh trước, rồi index.json và tệp chữ để tìm vào kho dữ liệu trong cùng một commit;
 * nhờ thứ tự đó, trang đã có trong index thì chắc chắn có ảnh. Trả về mọi trang của cuốn sau khi ghi.
 */
export async function saveScan(cfg: StoreConfig, bookId: string, changed: ScanPage[], images: Map<string, Blob>, message: string): Promise<ScanPage[]> {
  const store = photosOf(cfg)
  if (images.size) {
    const files: TreeFile[] = []
    for (const [img, b] of images) files.push(treeFile(`scans/${bookId}/${img}`, await putBlob(store, toB64(new Uint8Array(await b.arrayBuffer())))))
    await commitTree(store, message, async () => ({ files, result: null }))
  }
  const pages = await commitTree(cfg, message, async (head) => {
    const all = mergePages(await readIndex(cfg, bookId, head), changed)
    const text = gzipSync(strToU8(JSON.stringify(scanText(all))), { level: 9, mtime: 0 })
    return {
      result: all,
      files: [
        treeFile(`scans/${bookId}/index.json`, await putBlob(cfg, utf8ToB64(JSON.stringify({ v: 1, pages: all } satisfies ScanFile, null, 1)))),
        treeFile(`texts/${scanTextId(bookId)}.json.gz`, await putBlob(cfg, toB64(text))),
      ],
    }
  })
  // Trang đã xóa thì xóa luôn ảnh, ở cả hai kho; không xóa được cũng không sao vì trang đã ra khỏi index.
  const gone = changed.filter((p) => p.gone && pages.find((x) => x.id === p.id)?.gone).map((p) => p.img)
  if (gone.length)
    for (const c of [store, cfg])
      await commitTree(c, message, async (head) => {
        const have = await photosIn(c, bookId, head)
        return { files: gone.filter((x) => have.has(x)).map((x) => treeFile(`scans/${bookId}/${x}`, null)), result: null }
      }).catch(() => undefined)
  void scannedBooks(cfg).then((ids) => ids.add(bookId), () => undefined)
  return pages
}

// ---------- Ảnh ----------

export const photoId = async (file: Blob) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-1', await file.arrayBuffer()))].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 12)

/** Thu ảnh về cạnh dài 1700px, đủ để đọc lại và đối chiếu (thường 100-300 KB). Trình duyệt tự xoay theo hướng máy lúc chụp. */
export const shrinkPhoto = async (file: Blob): Promise<Blob> => {
  const bmp = await createImageBitmap(file)
  const k = Math.min(1, 1700 / Math.max(bmp.width, bmp.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bmp.width * k)
  canvas.height = Math.round(bmp.height * k)
  const c = canvas.getContext('2d')!
  c.imageSmoothingQuality = 'high'
  c.drawImage(bmp, 0, 0, canvas.width, canvas.height)
  bmp.close()
  return new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('Không xử lý được ảnh'))), 'image/jpeg', 0.7))
}

