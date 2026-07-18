import { describe, it, expect } from 'vitest'
import { searchBeverages, beverageUrl } from './search'
import type { Cocktail, Spirit, Wine } from '../types'

const wine = (id: string, ko: string, en: string) => ({ id, name_ko: ko, name_en: en }) as Wine
const spirit = (id: string, ko: string, en: string) => ({ id, name_ko: ko, name_en: en }) as Spirit
const cocktail = (id: string, ko: string, en: string) =>
  ({ id, name_ko: ko, name_en: en }) as Cocktail

const wines = [wine('w1', '몬테스 알파', 'Montes Alpha'), wine('w2', '알타 비스타', 'Alta Vista')]
const spirits = [spirit('s1', '발베니 12', 'Balvenie 12')]
const cocktails = [cocktail('c1', '몬테카를로', 'Monte Carlo')]

describe('searchBeverages', () => {
  it('빈 쿼리는 빈 결과', () => {
    expect(searchBeverages('', wines, spirits, cocktails)).toEqual([])
    expect(searchBeverages('   ', wines, spirits, cocktails)).toEqual([])
  })

  it('한글 부분 일치 + 영문 대소문자 무시', () => {
    expect(searchBeverages('알파', wines, spirits, cocktails).map((h) => h.id)).toEqual(['w1'])
    expect(searchBeverages('balvenie', wines, spirits, cocktails).map((h) => h.id)).toEqual(['s1'])
    expect(searchBeverages('MONTES', wines, spirits, cocktails).map((h) => h.id)).toEqual(['w1'])
  })

  it('한글 접두 일치가 비접두(부분) 일치보다 앞으로 정렬', () => {
    // '피에몬테 로쏘'는 '몬테'를 포함하지만 접두가 아님 — 접두 일치 뒤로 밀려야 함
    const withPartial = [...wines, wine('w3', '피에몬테 로쏘', 'Piemonte Rosso')]
    const hits = searchBeverages('몬테', withPartial, spirits, cocktails)
    expect(hits.map((h) => h.id)).toEqual(['w1', 'c1', 'w3'])
    expect(hits.at(-1)!.name_ko.startsWith('몬테')).toBe(false)
  })

  it('종류 혼합 검색 + limit 적용', () => {
    const hits = searchBeverages('a', wines, spirits, cocktails, 2)
    expect(hits).toHaveLength(2)
  })

  it('쿼리 앞뒤 공백 무시', () => {
    expect(searchBeverages('  알파  ', wines, spirits, cocktails).map((h) => h.id)).toEqual(['w1'])
  })
})

describe('beverageUrl', () => {
  it('종류별 상세 경로', () => {
    const [w] = searchBeverages('알파', wines, spirits, cocktails)
    const [s] = searchBeverages('발베니', wines, spirits, cocktails)
    const [c] = searchBeverages('카를로', wines, spirits, cocktails)
    expect(beverageUrl(w)).toBe('/wine/w1')
    expect(beverageUrl(s)).toBe('/spirit/s1')
    expect(beverageUrl(c)).toBe('/cocktail/c1')
  })
})
