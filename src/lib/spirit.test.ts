import { describe, it, expect } from 'vitest'
import { buyIndicator, highballRecipes, serveSuggestions, spiritMonthsLeft } from './spirit'
import { expiringItems, ingredientDaysLeft, cocktailsUsingIngredient } from './bar'
import type { BarInventoryItem, Cocktail, CocktailIngredient, Ingredient, PriceRecord, Spirit } from '../types'

const spirit = (over: Partial<Spirit> & { id: string }): Spirit =>
  ({
    name_ko: over.id,
    category: 'whisky',
    subcategory: 'blended',
    abv: 40,
    peat_level: 0,
    sweetness: 2,
    recommended_serve: ['highball'],
    open_shelf_life_months: 24,
    ...over,
  }) as Spirit

const rec = (price: number, date: string): PriceRecord => ({
  id: `${price}-${date}`,
  wine_id: null,
  spirit_id: 's',
  channel: 'emart',
  price_krw: price,
  recorded_at: date,
  is_sale: false,
  note: '',
})

describe('serveSuggestions / highballRecipes', () => {
  it('recommended_serve 순서대로 이유 포함', () => {
    const s = serveSuggestions(spirit({ id: 'x', recommended_serve: ['neat', 'highball'] }))
    expect(s.map((x) => x.style)).toEqual(['neat', 'highball'])
    expect(s[0].reason).toBeTruthy()
  })
  it('피트 위스키 → 탄산수 하이볼', () => {
    const r = highballRecipes(spirit({ id: 'islay', peat_level: 4 }))
    expect(r[0].mixer).toBe('탄산수')
  })
  it('버번 → 진저에일 포함', () => {
    const r = highballRecipes(spirit({ id: 'bourbon', subcategory: 'bourbon' }))
    expect(r.map((x) => x.mixer)).toContain('진저에일')
  })
})

describe('buyIndicator', () => {
  const today = new Date(2026, 6, 15)
  it('평균 대비 -10% → good_time (E4 게이트)', () => {
    const records = [
      rec(50000, '2026-02-01'),
      rec(50000, '2026-03-01'),
      rec(50000, '2026-04-01'),
      rec(40000, '2026-07-01'), // 최신 저가
    ]
    const ind = buyIndicator(records, today)!
    expect(ind.verdict).toBe('good_time')
    expect(ind.currentLowest).toBe(40000)
    expect(ind.diffPct).toBeLessThan(-5)
  })
  it('데이터 없음 → null', () => {
    expect(buyIndicator([], today)).toBeNull()
  })
  it('6개월보다 오래된 레코드 제외', () => {
    const ind = buyIndicator([rec(99999, '2025-01-01'), rec(50000, '2026-07-01')], today)!
    expect(ind.sixMonthAvg).toBe(50000)
  })
})

describe('spiritMonthsLeft — 월 단위 (E4 게이트: 와인 days와 분기)', () => {
  const s = spirit({ id: 'w', open_shelf_life_months: 24 })
  it('오픈 직후 → 약 24개월', () => {
    const left = spiritMonthsLeft('2026-07-15', s, new Date(2026, 6, 15))
    expect(left).toBeGreaterThanOrEqual(23)
    expect(left).toBeLessThanOrEqual(24)
  })
  it('미오픈 → null', () => {
    expect(spiritMonthsLeft(null, s, new Date())).toBeNull()
  })
})

describe('bar 재료 타이머', () => {
  const vermouth: Ingredient = {
    id: 'sweet-vermouth',
    name_ko: '스위트 베르무트',
    name_en: 'Sweet Vermouth',
    type: 'liqueur',
    spirit_id: null,
    avg_price_krw: 20000,
    shelf_life_after_open_days: 45,
    is_pantry_item: false,
  }
  const item = (over: Partial<BarInventoryItem>): BarInventoryItem => ({
    id: 'i1',
    user_id: 'u',
    ingredient_id: 'sweet-vermouth',
    opened_at: null,
    amount_left: 'full',
    purchased_price_krw: null,
    note: '',
    ...over,
  })

  it('오픈 45일 기한 계산', () => {
    expect(ingredientDaysLeft(item({ opened_at: '2026-07-01' }), vermouth, new Date(2026, 6, 15))).toBe(31)
  })
  it('미오픈/기한없음 → null', () => {
    expect(ingredientDaysLeft(item({}), vermouth, new Date())).toBeNull()
    expect(
      ingredientDaysLeft(
        item({ opened_at: '2026-07-01' }),
        { ...vermouth, shelf_life_after_open_days: null },
        new Date(),
      ),
    ).toBeNull()
  })
  it('임박 목록 가까운 순 + 칵테일 제안', () => {
    const juice: Ingredient = { ...vermouth, id: 'lime-juice', shelf_life_after_open_days: 4 }
    const inv = [
      item({ id: 'a', ingredient_id: 'lime-juice', opened_at: '2026-07-13' }),
      item({ id: 'b', opened_at: '2026-06-01' }), // 베르무트, 기한 지남
    ]
    const exp = expiringItems(inv, [vermouth, juice], new Date(2026, 6, 15))
    expect(exp[0].item.id).toBe('b') // 지난 것이 가장 급함
    expect(exp).toHaveLength(2)

    const recipes: CocktailIngredient[] = [
      { cocktail_id: 'gimlet', ingredient_id: 'lime-juice', amount: 15, unit: 'ml', is_optional: false, sort_order: 1 },
    ]
    const cocktails = [{ id: 'gimlet', name_ko: '김렛' } as Cocktail]
    expect(cocktailsUsingIngredient('lime-juice', recipes, cocktails)[0].id).toBe('gimlet')
  })
})
