import { describe, it, expect } from 'vitest'
import {
  buildChatSystem,
  filterRecommendations,
  ownedIngredientNames,
  pickMakeableCocktails,
  pickWineCandidates,
  validateChatInput,
} from './chat'
import { AiError } from './types'
import type { CanMakeContext } from '../canMake'
import type { Cocktail, CocktailIngredient, Ingredient, IngredientSubstitution, Wine } from '../../types'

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

const recipe = (cocktailId: string, ingredientId: string): CocktailIngredient => ({
  cocktail_id: cocktailId,
  ingredient_id: ingredientId,
  amount: 45,
  unit: 'ml',
  is_optional: false,
  sort_order: 0,
})

const wine = (over: Partial<Wine> & { id: string }): Wine => ({
  name_ko: over.id,
  name_en: over.id,
  type: 'red',
  grape_varieties: ['메를로'],
  country: '프랑스',
  region: '',
  vintage_note: '',
  sweetness: 2,
  acidity: 3,
  body: 3,
  tannin: 3,
  abv: 13,
  avg_price_krw: 20000,
  price_tier: 'mid',
  description_ko: '',
  beginner_friendly: true,
  image_url: null,
  serving_temp_min: 14,
  serving_temp_max: 18,
  open_shelf_life_days: 5,
  glass_type: 'bordeaux',
  price_note: '',
  ...over,
})

const substitutions: IngredientSubstitution[] = [
  { original_id: 'lime', substitute_id: 'lemon', quality: 'good', ratio_note: '1:1', note_ko: '' },
]

const ctx: CanMakeContext = {
  cocktails: [cocktail({ id: 'gin-tonic' }), cocktail({ id: 'gimlet' })],
  recipes: [
    recipe('gin-tonic', 'gin'),
    recipe('gin-tonic', 'tonic'),
    recipe('gimlet', 'gin'),
    recipe('gimlet', 'lime'),
  ],
  ingredients: [ing({ id: 'gin' }), ing({ id: 'tonic' }), ing({ id: 'lime' }), ing({ id: 'lemon' })],
  substitutions,
  ownedIngredientIds: new Set(['gin', 'tonic', 'lemon']),
}

describe('chat', () => {
  it.each([
    ['  ', {}, '메시지가 비어 있어요'],
    ['가'.repeat(501), {}, '질문이 너무 길어요'],
    ['추천해줘', { type: 'beer' as never }, '알 수 없는 와인 타입이에요'],
    ['추천해줘', { budget_max: 0 }, '예산 값이 올바르지 않아요'],
    ['추천해줘', { budget_max: NaN }, '예산 값이 올바르지 않아요'],
    ['추천해줘', { budget_max: 30000, type: 'red' as const }, null],
  ])('validateChatInput(%s)', (msg, opts, expected) => {
    expect(validateChatInput(msg, opts)).toBe(expected)
  })

  it('와인 후보: 필터 후 가격 오름차순 20개', () => {
    const list = Array.from({ length: 25 }, (_, i) =>
      wine({ id: `w${i}`, avg_price_krw: 50000 - i * 1000, type: 'red' }),
    )
    const picked = pickWineCandidates(
      [...list, wine({ id: 'white', avg_price_krw: 1000, type: 'white' })],
      { type: 'red', budget_max: 45000 },
    )
    expect(picked).toHaveLength(20)
    expect(picked[0].avg_price_krw).toBe(26000)
    expect(picked.every((w) => w.type === 'red' && w.avg_price_krw <= 45000)).toBe(true)
  })

  it('칵테일 후보: 직접 보유만, 대체재 쓰는 레시피는 제외', () => {
    expect(pickMakeableCocktails(ctx).map((c) => c.id)).toEqual(['gin-tonic'])
  })

  it('보유 재료가 없으면 칵테일 후보 없음', () => {
    expect(pickMakeableCocktails({ ...ctx, ownedIngredientIds: new Set() })).toEqual([])
  })

  it('보유 재료 이름 목록', () => {
    expect(ownedIngredientNames(ctx).sort()).toEqual(['gin', 'lemon', 'tonic'])
  })

  it('시스템 프롬프트: 절대 규칙과 후보 id 포함, 칵테일 없으면 칵테일 절 생략', () => {
    const s = buildChatSystem([wine({ id: 'w1', avg_price_krw: 10000, type: 'red' })], [], [])
    expect(s).toContain('절대 규칙')
    expect(s).toContain('"w1"')
    expect(s).not.toContain('보유 재료로 지금 만들 수 있는 칵테일')
  })

  it('시스템 프롬프트: 칵테일이 있으면 보유 재료와 칵테일 절 포함', () => {
    const s = buildChatSystem([wine({ id: 'w1' })], [cocktail({ id: 'gin-tonic' })], ['gin', 'tonic'])
    expect(s).toContain('## 사용자 홈바 보유 재료\ngin, tonic\n')
    expect(s).toContain('"gin-tonic"')
  })

  it('추천 필터: 후보 밖 id 제거, 누락 배열은 []', () => {
    const r = filterRecommendations(
      {
        reply: '좋아요',
        recommendations: [
          { wine_id: 'w1', reason: 'a' },
          { wine_id: 'fake', reason: 'b' },
          { cocktail_id: 'nope', reason: 'c' },
        ],
      },
      new Set(['w1']),
      new Set(),
    )
    expect(r.recommendations).toEqual([{ wine_id: 'w1', reason: 'a' }])
    expect(filterRecommendations({ reply: 'hi' }, new Set(), new Set()).recommendations).toEqual([])
  })

  it('추천 필터: 객체가 아닌 항목은 건너뛰고 문자열이 아닌 reason은 빈 문자열', () => {
    const r = filterRecommendations(
      { reply: 'hi', recommendations: [null, 'w1', ['w1'], { wine_id: 'w1', reason: { x: 1 } }] },
      new Set(['w1']),
      new Set(),
    )
    expect(r.recommendations).toEqual([{ wine_id: 'w1', reason: '' }])
  })

  it('reply가 문자열이 아니면 bad_response', () => {
    expect(() => filterRecommendations({ recommendations: [] }, new Set(), new Set())).toThrow(AiError)
  })
})
