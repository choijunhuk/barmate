import { describe, it, expect } from 'vitest'
import { weeklyAlcohol, WEEKLY_LOW_RISK_GRAMS } from './alcohol'
import { planWelcomeCocktail } from './party'
import { recommendGiftSpirits } from './gift'
import type { CellarEntry, Cocktail, CocktailIngredient, Ingredient, Spirit } from '../types'

const entry = (over: Partial<CellarEntry> & { id: string }): CellarEntry => ({
  user_id: 'u',
  wine_id: null,
  custom_wine_name: null,
  rating: 4,
  one_liner: '',
  photo_url: null,
  drank_at: '2026-07-13', // 월요일
  opened_at: null,
  tags: [],
  ...over,
})

const spirit = (over: Partial<Spirit> & { id: string }): Spirit =>
  ({
    name_ko: over.id,
    category: 'whisky',
    abv: 40,
    peat_level: 0,
    avg_price_krw: 50000,
    beginner_friendly: true,
    ...over,
  }) as Spirit

describe('weeklyAlcohol (절주 톤 트래커)', () => {
  it('스피릿 1잔 = 30ml 기준 알코올 g 환산, 주 단위 그룹', () => {
    const s = spirit({ id: 'w1', abv: 40 })
    const weeks = weeklyAlcohol(
      [
        entry({ id: '1', spirit_id: 'w1', drank_at: '2026-07-13' }),
        entry({ id: '2', spirit_id: 'w1', drank_at: '2026-07-14' }), // 같은 주
        entry({ id: '3', spirit_id: 'w1', drank_at: '2026-07-06' }), // 이전 주
      ],
      [],
      [s],
      [],
    )
    expect(weeks).toHaveLength(2)
    expect(weeks[1].weekStart).toBe('2026-07-13')
    expect(weeks[1].drinks).toBe(2)
    // 30ml × 40% × 0.789 ≈ 9.5g × 2잔 = 19g
    expect(weeks[1].grams).toBe(19)
    expect(weeks[1].overLowRisk).toBe(false)
  })

  it('저위험 상한 초과 플래그 (중립 정보)', () => {
    const s = spirit({ id: 'w1', abv: 40 })
    const many = Array.from({ length: 12 }, (_, i) =>
      entry({ id: `e${i}`, spirit_id: 'w1', drank_at: '2026-07-13' }),
    )
    const weeks = weeklyAlcohol(many, [], [s], [])
    expect(weeks[0].grams).toBeGreaterThan(WEEKLY_LOW_RISK_GRAMS)
    expect(weeks[0].overLowRisk).toBe(true)
  })
})

describe('planWelcomeCocktail', () => {
  const cocktail: Cocktail = {
    id: 'gin-tonic',
    name_ko: '진토닉',
    difficulty: 1,
    technique: 'build',
  } as Cocktail
  const gin: Ingredient = { id: 'gin-dry', name_ko: '드라이 진' } as Ingredient
  const recipes: CocktailIngredient[] = [
    { cocktail_id: 'gin-tonic', ingredient_id: 'gin-dry', amount: 45, unit: 'ml', is_optional: false, sort_order: 0 },
  ]

  it('인원수만큼 재료량 배수', () => {
    const plan = planWelcomeCocktail([cocktail], recipes, [gin], 4)!
    expect(plan.cocktail.id).toBe('gin-tonic')
    expect(plan.ingredients[0].amount).toBe(180) // 45 × 4
  })
  it('칵테일 없으면 null', () => {
    expect(planWelcomeCocktail([], [], [], 2)).toBeNull()
  })
})

describe('recommendGiftSpirits', () => {
  it('상사 → 위스키만, 강피트 감점 (E5 게이트)', () => {
    const spirits = [
      spirit({ id: 'johnnie-walker-black', peat_level: 1, avg_price_krw: 45000 }),
      spirit({ id: 'ardbeg-10', peat_level: 5, avg_price_krw: 48000 }),
      spirit({ id: 'tanqueray-london-dry', category: 'gin', avg_price_krw: 40000 }),
    ]
    const picks = recommendGiftSpirits(spirits, 'boss', 50000)
    expect(picks.every((s) => s.category === 'whisky')).toBe(true)
    expect(picks[0].id).toBe('johnnie-walker-black')
  })
  it('예산 하드컷', () => {
    const picks = recommendGiftSpirits([spirit({ id: 'x', avg_price_krw: 90000 })], 'boss', 50000)
    expect(picks).toHaveLength(0)
  })
})
