import { barExpansions } from './barExpansion'
import { describe, it, expect } from 'vitest'
import { buildShoppingList, matchAll, matchCocktail, scaleAmount, type CanMakeContext } from './canMake'
import type { Cocktail, CocktailIngredient, Ingredient, IngredientSubstitution } from '../types'

const ing = (over: Partial<Ingredient> & { id: string }): Ingredient => ({
  name_ko: over.id,
  name_en: over.id,
  type: 'mixer',
  spirit_id: null,
  avg_price_krw: 5000,
  shelf_life_after_open_days: null,
  is_pantry_item: false,
  ...over,
})

const cocktail = (over: Partial<Cocktail> & { id: string }): Cocktail => ({
  name_ko: over.id,
  name_en: over.id,
  base_spirit_category: 'gin',
  difficulty: 1,
  technique: 'build',
  glass_type: '하이볼 글라스',
  abv_estimate: 10,
  sweetness: 2,
  description_ko: '',
  story_ko: '',
  image_url: null,
  is_classic: true,
  ...over,
})

const recipe = (
  cocktailId: string,
  ingredientId: string,
  over: Partial<CocktailIngredient> = {},
): CocktailIngredient => ({
  cocktail_id: cocktailId,
  ingredient_id: ingredientId,
  amount: 45,
  unit: 'ml',
  is_optional: false,
  sort_order: 0,
  ...over,
})

const gin = ing({ id: 'gin-dry', type: 'spirit', avg_price_krw: 30000 })
const tonic = ing({ id: 'tonic-water', avg_price_krw: 1500 })
const campari = ing({ id: 'campari', type: 'liqueur', avg_price_krw: 35000 })
const vermouth = ing({ id: 'sweet-vermouth', type: 'liqueur', avg_price_krw: 20000 })
const lime = ing({ id: 'lime-juice', type: 'juice' })
const lemon = ing({ id: 'lemon-juice', type: 'juice' })
const sugar = ing({ id: 'sugar', type: 'other', is_pantry_item: true })

const ginTonic = cocktail({ id: 'gin-tonic' })
const negroni = cocktail({ id: 'negroni', technique: 'stir', difficulty: 2 })
const gimlet = cocktail({ id: 'gimlet', technique: 'shake' })

const ingredients = [gin, tonic, campari, vermouth, lime, lemon, sugar]
const cocktails = [ginTonic, negroni, gimlet]
const recipes = [
  recipe('gin-tonic', 'gin-dry'),
  recipe('gin-tonic', 'tonic-water', { unit: 'filled', amount: 1 }),
  recipe('negroni', 'gin-dry'),
  recipe('negroni', 'campari'),
  recipe('negroni', 'sweet-vermouth'),
  recipe('gimlet', 'gin-dry'),
  recipe('gimlet', 'lime-juice', { amount: 15 }),
  recipe('gimlet', 'sugar', { unit: 'tsp', amount: 1 }),
]
const substitutions: IngredientSubstitution[] = [
  {
    original_id: 'lime-juice',
    substitute_id: 'lemon-juice',
    quality: 'good',
    ratio_note: '1:1',
    note_ko: '살짝 더 새콤',
  },
]

function ctx(owned: string[], subs = substitutions): CanMakeContext {
  return {
    cocktails,
    recipes,
    ingredients,
    substitutions: subs,
    ownedIngredientIds: new Set(owned),
  }
}

describe('matchCocktail', () => {
  // 스펙 게이트: 진+토닉 보유 → 진토닉 "바로 가능"
  it('진+토닉 보유 → 진토닉 ready', () => {
    const m = matchCocktail(ginTonic, ctx(['gin-dry', 'tonic-water']))
    expect(m.status).toBe('ready')
    expect(m.substitutionsUsed).toHaveLength(0)
  })

  // 스펙 게이트: 캄파리 없으면 네그로니 "1개만 더" + 최저가
  it('캄파리 없음 → 네그로니 one_more + 가격', () => {
    const m = matchCocktail(negroni, ctx(['gin-dry', 'sweet-vermouth']))
    expect(m.status).toBe('one_more')
    expect(m.missing[0].ingredient.id).toBe('campari')
    expect(m.missing[0].lowestPrice).toBe(35000)
  })

  it('good 대체(라임→레몬)로 ready, 대체 정보 노출', () => {
    const m = matchCocktail(gimlet, ctx(['gin-dry', 'lemon-juice']))
    expect(m.status).toBe('ready')
    expect(m.substitutionsUsed[0].useIngredient.id).toBe('lemon-juice')
    expect(m.substitutionsUsed[0].quality).toBe('good')
  })

  it('emergency 대체만 가능 → 비상 버전', () => {
    const subs: IngredientSubstitution[] = [
      { original_id: 'campari', substitute_id: 'sweet-vermouth', quality: 'emergency', ratio_note: '1:1', note_ko: '쓴맛 부족' },
    ]
    const m = matchCocktail(negroni, ctx(['gin-dry', 'sweet-vermouth'], subs))
    expect(m.status).toBe('emergency')
  })

  it('팬트리 재료(설탕)는 항상 보유 취급', () => {
    const m = matchCocktail(gimlet, ctx(['gin-dry', 'lime-juice']))
    expect(m.status).toBe('ready')
  })

  it('2개 이상 부족 → missing_many', () => {
    const m = matchCocktail(negroni, ctx(['gin-dry']))
    expect(m.status).toBe('missing_many')
    expect(m.missing).toHaveLength(2)
  })

  // 스펙 게이트: 대체재 체인/순환 무한루프 방지 (단일 홉만 — 순환 데이터에도 종료)
  it('대체재 그래프 순환에도 종료 (단일 홉)', () => {
    const cyclic: IngredientSubstitution[] = [
      { original_id: 'campari', substitute_id: 'sweet-vermouth', quality: 'good', ratio_note: '', note_ko: '' },
      { original_id: 'sweet-vermouth', substitute_id: 'campari', quality: 'good', ratio_note: '', note_ko: '' },
    ]
    // campari 대체(sweet-vermouth)도 미보유 → 체인 안 따라가고 missing 처리
    const m = matchCocktail(negroni, ctx(['gin-dry'], cyclic))
    expect(m.status).toBe('missing_many')
  })

  it('직접 보유가 대체보다 우선', () => {
    const m = matchCocktail(gimlet, ctx(['gin-dry', 'lime-juice', 'lemon-juice']))
    expect(m.substitutionsUsed).toHaveLength(0)
  })
})

describe('matchAll', () => {
  it('ready 먼저, one_more 뒤따름', () => {
    const result = matchAll(ctx(['gin-dry', 'tonic-water', 'sweet-vermouth']))
    expect(result[0].cocktail.id).toBe('gin-tonic') // ready
    const negroni = result.find((m) => m.cocktail.id === 'negroni')
    expect(negroni?.status).toBe('one_more') // campari만 부족
  })

  it('missing_many는 기본 제외', () => {
    const result = matchAll(ctx(['tonic-water'])) // gin 없음 → negroni/gimlet 다수 부족
    expect(result.map((m) => m.cocktail.id)).not.toContain('negroni')
  })

  it('one_more는 부족 재료 싼 순', () => {
    const result = matchAll(ctx(['gin-dry', 'sweet-vermouth', 'lemon-juice']))
    // gimlet: lime→lemon good 대체로 ready. gin-tonic: tonic(1500) one_more. negroni: campari(35000) one_more
    expect(result.map((m) => m.cocktail.id)).toEqual(['gimlet', 'gin-tonic', 'negroni'])
  })
})

describe('buildShoppingList', () => {
  it('부족 재료 합산 + 중복 1회 + 보유 제외', () => {
    const list = buildShoppingList(['gin-tonic', 'negroni'], ctx(['gin-dry']))
    const ids = list.items.map((i) => i.ingredient.id).sort()
    expect(ids).toEqual(['campari', 'sweet-vermouth', 'tonic-water'])
    expect(list.total).toBe(1500 + 35000 + 20000)
    expect(list.hasUnknownPrice).toBe(false)
  })

  it('같은 재료를 쓰는 칵테일 2개 → 재료 1회, forCocktails 2개', () => {
    const list = buildShoppingList(['negroni', 'gimlet'], ctx(['tonic-water']))
    const ginItem = list.items.find((i) => i.ingredient.id === 'gin-dry')
    expect(ginItem?.forCocktails).toHaveLength(2)
  })
})

describe('scaleAmount', () => {
  it('ml은 배수, filled는 유지', () => {
    expect(scaleAmount(recipe('x', 'gin-dry', { amount: 45, unit: 'ml' }), 2)).toBe(90)
    expect(scaleAmount(recipe('x', 'tonic-water', { amount: 1, unit: 'filled' }), 4)).toBe(1)
  })
})

describe('scaleAmount piece 배수', () => {
  it('piece는 인분 비례 (가니시 개수), filled만 고정', () => {
    expect(scaleAmount(recipe('x', 'lime', { amount: 1, unit: 'piece' }), 4)).toBe(4)
  })
})

describe('홈바 확장 추천', () => {
  function expand(context: CanMakeContext) {
    return barExpansions(matchAll(context, true), context.ingredients, context.substitutions)
  }

  it('보유한 진과 토닉은 제외하고 네그로니에 필요한 두 병만 묶는다', () => {
    const results = expand(ctx(['gin-dry', 'tonic-water']))
    expect(results).toEqual([{ bottles: [campari, vermouth], cocktails: [negroni], cost: 55000 }])
    expect(expand(ctx(['gin-dry', 'tonic-water', 'campari']))).toEqual([
      { bottles: [vermouth], cocktails: [negroni], cost: 20000 },
    ])
  })

  it('두 병의 개별 메뉴와 함께 필요한 메뉴를 합치고 대체 가능한 메뉴는 중복하지 않는다', () => {
    const context = ctx(['gin-dry'])
    context.recipes = [
      recipe(ginTonic.id, campari.id), recipe(gimlet.id, vermouth.id),
      recipe(negroni.id, campari.id), recipe(negroni.id, vermouth.id),
    ]
    const pair = expand(context).find((o) => o.bottles.length === 2)
    expect(new Set(pair?.cocktails)).toEqual(new Set(cocktails))
    context.substitutions = [{ ...substitutions[0], original_id: vermouth.id, substitute_id: campari.id }]
    const results = expand(context)
    expect(results.some((o) => o.bottles.length === 2)).toBe(false)
    expect(results.find((o) => o.bottles[0] === campari)?.cocktails).toHaveLength(3)
  })

  it('미집계 시세를 0원으로 계산하지 않으며 비상 대체품을 추천하지 않는다', () => {
    const context = ctx(['gin-dry', 'campari'])
    context.ingredients = [...ingredients, ing({ id: 'unknown', type: 'liqueur', avg_price_krw: null })]
    context.substitutions = [{ ...substitutions[0], original_id: vermouth.id, substitute_id: 'unknown' }]
    expect(expand(context).find((o) => o.bottles[0].id === 'unknown')?.cost).toBeNull()
    context.substitutions[0].quality = 'emergency'
    expect(expand(context).map((o) => o.bottles[0].id)).toEqual([vermouth.id])
  })
})
