import { describe, it, expect } from 'vitest'
import { cocktailsUsingIngredient, expiringItems, ingredientDaysLeft, newBottles, parseBottleList, PASTE_LIMIT } from './bar'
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

describe('newBottles', () => {
  it('같은 재료라도 브랜드가 다르면 따로, 같은 병을 두 번 읽은 것과 가진 병은 뺀다', () => {
    const owned = [item({ id: 'a', ingredient_id: 'whisky-blended-scotch', label: '조니워커 블랙' })]
    expect(newBottles([
      { id: 'whisky-blended-scotch', label: '조니워커 블랙' },
      { id: 'whisky-blended-scotch', label: '조니워커 블루' },
      { id: 'whisky-blended-scotch', label: '조니워커 블루' },
      { id: 'melon-liqueur', label: 'Midori' },
      { id: 'melon-liqueur', label: '' },
      { id: '', label: 'Mystery Bottle' },
    ], owned)).toEqual([
      { id: 'whisky-blended-scotch', label: '조니워커 블루' },
      { id: 'melon-liqueur', label: 'Midori' },
    ])
  })
  it('기본 재료는 브랜드 없이 있다/없다만', () => {
    expect(newBottles([{ id: 'cola', label: '코카콜라' }, { id: 'cola', label: '펩시' }], [])).toEqual([{ id: 'cola', label: '' }])
    expect(newBottles([{ id: 'cola', label: '코카콜라' }], [item({ id: 'c', ingredient_id: 'cola' })])).toEqual([])
  })
  it('이름 없는 병은 같은 재료 병을 이미 가졌으면 등록하지 않는다', () => {
    expect(newBottles([{ id: 'gin', label: '' }], [item({ id: 'g', ingredient_id: 'gin', label: '탱커레이' })])).toEqual([])
  })
})

describe('parseBottleList', () => {
  it('줄·쉼표로 나누고 글머리표·번호·빈 줄·중복을 뺀다', () => {
    expect(parseBottleList('- 미도리\r\n\n• 짐빔, 콜라\n1. 안동소주\n미도리')).toEqual(['미도리', '짐빔', '콜라', '안동소주'])
  })
  it('숫자로 시작하는 이름은 그대로 둔다', () => {
    expect(parseBottleList('1800 실버\n1.5리터 콜라')).toEqual(['1800 실버', '1.5리터 콜라'])
  })
  it('빈 입력은 빈 목록, 너무 길면 자른다', () => {
    expect(parseBottleList(' \n ')).toEqual([])
    expect(parseBottleList(Array.from({ length: PASTE_LIMIT + 5 }, (_, i) => `술${i}`).join('\n'))).toHaveLength(PASTE_LIMIT)
  })
})
