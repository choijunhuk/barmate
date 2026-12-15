import { expect, it } from 'vitest'
import { isPlainVodkaName } from './plainVodka'

it('plain vodka and Korean aliases match without including flavored vodka', () => {
  expect(isPlainVodkaName('Kirkland Signature American Vodka Grain')).toBe(true)
  expect(isPlainVodkaName('커클랜드 아메리칸 보드카')).toBe(true)
  expect(isPlainVodkaName('Absolut Citron Vodka')).toBe(false)
  expect(isPlainVodkaName('딸기향 보드카')).toBe(false)
  expect(isPlainVodkaName('보드카 토닉')).toBe(false)
  expect(isPlainVodkaName('Vodka Martini')).toBe(false)
})
