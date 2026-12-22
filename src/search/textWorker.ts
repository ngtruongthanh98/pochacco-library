/// <reference lib="webworker" />
import { gunzipSync, strFromU8 } from 'fflate'
import type { BookText } from '../data/pdfText'
import { compileQuery, searchApprox, searchText, type TextResult } from './textSearch'

export type Ask = { n: number; key: string; q: string; approx: boolean; gz: ArrayBuffer | null }
export type Reply = { n: number } & ({ result: TextResult } | { need: true } | { error: string })

// Giữ vài cuốn vừa giải nén để tìm lại cho nhanh; giữ hết thì điện thoại không đủ bộ nhớ.
const KEEP = 12
const open = new Map<string, BookText>()

self.onmessage = (e: MessageEvent<Ask>) => {
  const { n, key, q, approx, gz } = e.data
  const reply = (r: Reply) => self.postMessage(r)
  try {
    let book = open.get(key)
    if (!book) {
      if (!gz) return reply({ n, need: true })
      book = JSON.parse(strFromU8(gunzipSync(new Uint8Array(gz)))) as BookText
    }
    open.delete(key)
    open.set(key, book)
    if (open.size > KEEP) open.delete(open.keys().next().value!)
    const re = approx ? null : compileQuery(q)
    reply({ n, result: approx ? searchApprox(book, q) : re ? searchText(book, re) : { total: 0, hits: [] } })
  } catch (err) {
    reply({ n, error: (err as Error).message })
  }
}
