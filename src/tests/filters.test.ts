import { expect, test } from 'vitest'
import { catalogMatcher } from '../search/catalogFilters'
import { formatRoute, parseRoute } from '../router'
import type { Book } from '../types/book'

test('lọc sách chưa có ảnh bìa, giữ được trong địa chỉ trang', () => {
  const b = (cover?: string) => ({ id: 'x', title: 'x', holdings: [], cover }) as unknown as Book
  const route = parseRoute('#/?anh-bia=thieu')
  expect([b(), b('repo:covers/x.jpg')].map(catalogMatcher(route.filters))).toEqual([true, false])
  expect(formatRoute(route)).toBe('#/?anh-bia=thieu')
})
