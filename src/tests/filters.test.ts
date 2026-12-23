import { expect, test } from 'vitest'
import { catalogMatcher } from '../search/catalogFilters'
import { formatRoute, parseRoute } from '../router'
import { matchFormat } from '../data/format'
import type { Book } from '../types/book'

test('lọc sách chưa có ảnh bìa, giữ được trong địa chỉ trang', () => {
  const b = (cover?: string) => ({ id: 'x', title: 'x', holdings: [], cover }) as unknown as Book
  const route = parseRoute('#/?anh-bia=thieu')
  expect([b(), b('repo:covers/x.jpg')].map(catalogMatcher(route.filters))).toEqual([true, false])
  expect(formatRoute(route)).toBe('#/?anh-bia=thieu')
})

test('lọc sách đã số hóa, giữ được trong địa chỉ trang', () => {
  const b = (id: string) => ({ id, title: id, holdings: [] }) as unknown as Book
  const route = parseRoute('#/?ban=da-so-hoa')
  const pdf = (textLayer?: string) => ({ ...b('c'), holdings: [{ kind: 'ebook', format: 'pdf', textLayer }] }) as unknown as Book
  const books = [b('a'), b('b'), pdf('ocr'), pdf('native'), pdf('none'), pdf()]
  expect(books.map((x) => matchFormat(x, route.fmt, new Set(['a'])))).toEqual([true, false, true, false, false, false])
  expect(formatRoute(route)).toBe('#/?ban=da-so-hoa')
})
