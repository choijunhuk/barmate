import { describe, it, expect } from 'vitest'
import { planParty } from './party'
import { recommendGift } from './gift'
import { getMoodRecommendation } from './mood'
import type { Pairing, Wine } from '../types'

const wine = (over: Partial<Wine> & { id: string }): Wine =>
  ({
    name_ko: over.id,
    type: 'red',
    sweetness: 2,
    acidity: 3,
    body: 3,
    tannin: 3,
    avg_price_krw: 20000,
    beginner_friendly: false,
    ...over,
  }) as Wine

const wines: Wine[] = [
  wine({ id: 'cava', type: 'sparkling', avg_price_krw: 15000, beginner_friendly: true }),
  wine({ id: 'champagne', type: 'sparkling', avg_price_krw: 80000 }),
  wine({ id: 'montes-alpha-cab', type: 'red', avg_price_krw: 45000 }),
  wine({ id: 'cheap-red', type: 'red', avg_price_krw: 12000 }),
  wine({ id: 'white1', type: 'white', avg_price_krw: 18000 }),
  wine({ id: 'port', type: 'dessert', avg_price_krw: 30000 }),
]

const pairings: Pairing[] = [
  {
    id: 'p1',
    food_name_ko: '삼겹살',
    food_category: '한식',
    match_level: 'specific',
    wine_type: null,
    wine_id: 'montes-alpha-cab',
    match_score: 5,
    reason_ko: '고기 지방과 탄닌',
  },
  {
    id: 'p2',
    food_name_ko: '삼겹살',
    food_category: '한식',
    match_level: 'category',
    wine_type: 'red',
    wine_id: null,
    match_score: 4,
    reason_ko: '레드 전반 무난',
  },
]

describe('planParty', () => {
  it('국내 가격 없는 참조 와인은 코스 예산에 넣지 않는다', () => {
    const reference = wine({ id: 'reference-red', avg_price_krw: null })
    const plan = planParty([reference, ...wines], pairings, { people: 2, menus: ['삼겹살'], budget: 100000 })
    if (!plan.ok) throw new Error('should be ok')
    expect(plan.slots.some((slot) => slot.wine.id === reference.id)).toBe(false)
    expect(recommendGift([reference, ...wines], 'boss', 50000).some((pick) => pick.id === reference.id)).toBe(false)
  })
  it('정상 구성: 스파클링 + 메인 + 잔 수 계산', () => {
    const plan = planParty(wines, pairings, { people: 2, menus: ['삼겹살'], budget: 100000 })
    expect(plan.ok).toBe(true)
    if (!plan.ok) return
    expect(plan.slots[0].role).toBe('식전 스파클링')
    expect(plan.slots.some((s) => s.role === '메인')).toBe(true)
    expect(plan.totalPrice).toBeLessThanOrEqual(100000)
    expect(plan.glassesPerPerson).toBe((plan.totalBottles * 5) / 2)
  })

  it('메뉴 페어링 specific 와인이 메인에 우선 반영', () => {
    const plan = planParty(wines, pairings, { people: 2, menus: ['삼겹살'], budget: 100000 })
    if (!plan.ok) throw new Error('should be ok')
    expect(plan.slots.filter((s) => s.role === '메인').map((s) => s.wine.id)).toContain(
      'montes-alpha-cab',
    )
  })

  it('예산 초과 → 실패 + 최소 예산 안내 (스펙 게이트)', () => {
    const plan = planParty(wines, pairings, { people: 2, menus: ['삼겹살'], budget: 20000 })
    expect(plan.ok).toBe(false)
    if (plan.ok) return
    expect(plan.message).toContain('예산')
    expect(plan.minBudget).toBeGreaterThan(20000)
  })

  it('4인 이상 → 메인 2병', () => {
    const plan = planParty(wines, pairings, { people: 4, menus: ['삼겹살'], budget: 200000 })
    if (!plan.ok) throw new Error('should be ok')
    expect(plan.slots.filter((s) => s.role === '메인')).toHaveLength(2)
  })
})

describe('recommendGift', () => {
  it('예산 하드컷 + 유명 브랜드 우선', () => {
    const picks = recommendGift(wines, 'boss', 50000)
    expect(picks.every((w) => w.avg_price_krw != null && w.avg_price_krw <= 50000)).toBe(true)
    expect(picks[0].id).toBe('montes-alpha-cab') // famous prefix + 예산 근접
  })
  it('수신자 타입 필터 (연인 → 로제/스파클링)', () => {
    const picks = recommendGift(wines, 'partner', 100000)
    expect(picks.every((w) => w.type === 'rose' || w.type === 'sparkling')).toBe(true)
  })
})

describe('getMoodRecommendation', () => {
  it('여름 저녁 → 화이트/스파클링', () => {
    const m = getMoodRecommendation(new Date(2026, 6, 15, 19))
    expect(m.types).toContain('white')
  })
  it('겨울 → 레드', () => {
    const m = getMoodRecommendation(new Date(2026, 0, 10, 12))
    expect(m.types).toContain('red')
  })
})
