import { describe, it, expect } from 'vitest'
import { cocktailsUsingIngredient, expiringItems, ingredientDaysLeft } from './bar'
import type { BarInventoryItem, Cocktail, CocktailIngredient, Ingredient } from '../types'

const TODAY = new Date('2026-07-15T12:00:00+09:00')

const item = (over: Partial<BarInventoryItem> & { id: string }): BarInventoryItem =>
  ({
    ingredient_id: 'gin',
    opened_at: null,
    amount_left: 'full',
    ...over,
  }) as BarInventoryItem

const ing = (over: Partial<Ingredient> & { id: string }): Ingredient =>
  ({
    shelf_life_after_open_days: 30,
    ...over,
  }) as Ingredient

describe('ingredientDaysLeft', () => {
  it('미개봉·기한정보 없음 → null', () => {
    expect(ingredientDaysLeft(item({ id: '1' }), ing({ id: 'gin' }), TODAY)).toBeNull()
    expect(
      ingredientDaysLeft(
        item({ id: '1', opened_at: '2026-07-01' }),
        ing({ id: 'gin', shelf_life_after_open_days: undefined as unknown as number }),
        TODAY,
      ),
    ).toBeNull()
  })

  it('오픈일 + 유통기한 - 오늘 = 남은 일수 (시각 무관 날짜 산술)', () => {
    // 7/1 오픈 + 30일 = 7/31 마감, 오늘 7/15 → 16일
    expect(ingredientDaysLeft(item({ id: '1', opened_at: '2026-07-01' }), ing({ id: 'gin' }), TODAY)).toBe(16)
  })

  it('기한 지난 재료는 음수', () => {
    expect(
      ingredientDaysLeft(
        item({ id: '1', opened_at: '2026-06-01' }),
        ing({ id: 'gin', shelf_life_after_open_days: 10 }),
        TODAY,
      ),
    ).toBeLessThan(0)
  })
})

describe('expiringItems', () => {
  it('withinDays 이내만, 임박순 정렬, 기한 지난 것 포함', () => {
    const ingredients = [
      ing({ id: 'vermouth', shelf_life_after_open_days: 30 }),
      ing({ id: 'tonic', shelf_life_after_open_days: 3 }),
      ing({ id: 'gin', shelf_life_after_open_days: 365 }),
    ]
    const inventory = [
      item({ id: 'a', ingredient_id: 'vermouth', opened_at: '2026-06-13' }), // 마감 7/13 → -2일
      item({ id: 'b', ingredient_id: 'tonic', opened_at: '2026-07-14' }), // 마감 7/17 → 2일
      item({ id: 'c', ingredient_id: 'gin', opened_at: '2026-07-01' }), // 351일 → 제외
      item({ id: 'd', ingredient_id: 'tonic' }), // 미개봉 → 제외
    ]
    const result = expiringItems(inventory, ingredients, TODAY)
    expect(result.map((r) => r.item.id)).toEqual(['a', 'b'])
    expect(result[0].daysLeft).toBe(-2)
  })
})

describe('cocktailsUsingIngredient', () => {
  it('해당 재료 쓰는 칵테일만', () => {
    const recipes = [
      { cocktail_id: 'gin-tonic', ingredient_id: 'gin' },
      { cocktail_id: 'gin-tonic', ingredient_id: 'tonic' },
      { cocktail_id: 'mojito', ingredient_id: 'rum' },
    ] as CocktailIngredient[]
    const cocktails = [{ id: 'gin-tonic' }, { id: 'mojito' }] as Cocktail[]
    expect(cocktailsUsingIngredient('gin', recipes, cocktails).map((c) => c.id)).toEqual([
      'gin-tonic',
    ])
  })
})
