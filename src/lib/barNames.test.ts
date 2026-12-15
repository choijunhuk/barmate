import { describe, expect, it } from 'vitest'
import { barNames } from './barNames'
import { matchShelf } from './ai/shelf'
import { spiritIngredientId } from './spiritIngredient'
import ingredients from '../data/seed/ingredients.json'
import catalog from '../data/seed/spirits.json'
import type { Spirit } from '../types'

const spirits = catalog as Spirit[]
const names = barNames(ingredients, spirits)
describe('브랜드와 재료 통합 검색', () => {
  it.each([
    ['미도리', 'melon-liqueur'], ['멜론리큐르', 'melon-liqueur'], ['Midori', 'melon-liqueur'],
    ['커클랜드 아메리카 보드카', 'vodka-plain'], ['Kahlua', 'coffee-liqueur'], ['깔루아', 'coffee-liqueur'],
    ['베일리스', 'irish-cream'], ['피치트리', 'peach-liqueur'], ['말리부', 'ba-coconut-rum'],
    ['봄베이 사파이어', 'gin-london-dry'], ['짐빔', 'bourbon'], ['잭 다니엘스', 'tennessee-whiskey'],
    ['Hennessy VSOP', 'ba-cognac'], ['라프로익 10년', 'scotch-peated'], ['패트론 실버', 'tequila-blanco'],
    ['바카디 카르타 블랑카', 'rum-white'], ['참이슬 후레쉬', 'soju-chamisul'],
    ['진로 토닉워터', 'tonic-water'], ['코카 콜라', 'cola'], ['생제르맹', 'ba-st-germain'],
  ])('%s → %s', (input, expected) => {
    expect(names.search(input)[0]).toBe(expected)
    const [bottle] = matchShelf({ bottles: [{ name_ko: input, name_en: '', kind: 'spirit', confidence: 'high' }] }, ingredients, spirits)
    expect(bottle.matched_ingredient_id).toBe(expected)
  })
  it('칵테일이나 모호한 브랜드를 임의 등록하지 않는다', () => {
    for (const name of ['미도리 사워', '커클랜드', 'Vodka Martini', 'Absolut Raspberri Vodka', '베일리스 애플파이']) {
      expect(names.exact(name)).toBeUndefined()
    }
  })
  it('카탈로그의 모든 자동 연결은 실제 레시피 재료를 가리킨다', () => {
    const ids = new Set(ingredients.map((i) => i.id))
    const mapped = spirits.map(spiritIngredientId).filter((id) => id !== undefined)
    expect(mapped.filter((id) => !ids.has(id))).toEqual([])
  })
})
