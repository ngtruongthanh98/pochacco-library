import { createContext, useContext } from 'react'
import type { Book } from '../types/book'
import type { Excerpt } from '../types/excerpt'
import type { StoreConfig } from './githubStore'
import type { RefList } from './refLists'

/** Những thứ mọi thẻ và biểu mẫu trích dẫn cùng cần, ở bất kỳ trang nào. */
export type QuoteTools = {
  cfg: StoreConfig | null
  /** Các bài viết (danh mục tài liệu tham khảo đã lưu) */
  papers: RefList[]
  /** Tạo bài viết mới, trả về id */
  newPaper: (name: string) => string
  /** Thêm sách vào danh mục tài liệu của một bài */
  addBooks: (paper: string, books: string[]) => void
  /** Mở sách đúng chỗ của trích dẫn */
  openSource: (book: Book, at: NonNullable<Excerpt['source']>) => void
}
export const QuoteToolsContext = createContext<QuoteTools>({ cfg: null, papers: [], newPaper: () => '', addBooks: () => {}, openSource: () => {} })
export const useQuoteTools = () => useContext(QuoteToolsContext)
