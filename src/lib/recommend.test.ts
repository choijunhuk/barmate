import { describe, it, expect } from 'vitest'
import { recommend, scoreWine, spinRoulette, tasteDistance, type TasteProfile } from './recommend'
import type { Wine } from '../types'

function makeWine(overrides: Partial<Wine> & { id: string }): Wine {
  return {
    name_ko: overrides.id,
    name_en: overrides.id,
    type: 'red',
    grape_varieties: [],
    country: '칠레',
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
    beginner_friendly: false,
    image_url: null,
    serving_temp_min: 16,
    serving_temp_max: 18,
    open_shelf_life_days: 3,
    glass_type: 'bordeaux',
    price_note: '가격은 대략적 시세이며 매장별 상이',
    ...overrides,
  }
}

const profile = (p: Partial<TasteProfile> = {}): TasteProfile => ({
  taste_sweetness: 3,
  taste_acidity: 3,
  taste_body: 3,
  taste_adventure: 2,
  ...p,
})

const sweet = makeWine({ id: 'sweet', sweetness: 5, body: 2, acidity: 2 })
const dry = makeWine({ id: 'dry', sweetness: 1, body: 4, acidity: 3 })
const midWine = makeWine({ id: 'mid', sweetness: 3, body: 3, acidity: 3 })

describe('recommend', () => {
  it('자료에 없는 맛 점수와 가격은 취향·예산 추천에서 제외한다', () => {
    const reference = makeWine({ id: 'reference', sweetness: null, acidity: null, body: null, avg_price_krw: null })
    expect(recommend(profile(), [reference, dry])).toEqual([dry])
    expect(spinRoulette([reference])).toBeNull()
  })
  // 1. 단맛 5 유저 1순위가 드라이면 실패 (스펙 명시 케이스)
  it('단맛 5 유저에게 스위트 와인이 드라이보다 앞선다', () => {
    const result = recommend(profile({ taste_sweetness: 5 }), [dry, sweet])
    expect(result[0].id).toBe('sweet')
  })

  // 2. 반대: 드라이 선호 유저
  it('단맛 1 유저에게 드라이 와인이 1순위', () => {
    const result = recommend(profile({ taste_sweetness: 1, taste_body: 4 }), [sweet, dry])
    expect(result[0].id).toBe('dry')
  })

  // 3. 완전 일치 와인이 1순위
  it('취향 벡터 완전 일치 와인이 1순위', () => {
    const result = recommend(profile(), [sweet, dry, midWine])
    expect(result[0].id).toBe('mid')
  })

  // 4. 예산 하드 컷
  it('예산 초과 와인은 절대 포함되지 않는다', () => {
    const pricey = makeWine({ id: 'pricey', sweetness: 3, body: 3, acidity: 3, avg_price_krw: 90000 })
    const result = recommend(profile(), [pricey, dry], { budgetMax: 30000 })
    expect(result.map((w) => w.id)).not.toContain('pricey')
  })

  // 5. 타입 필터
  it('type 필터 적용', () => {
    const white = makeWine({ id: 'white', type: 'white' })
    const result = recommend(profile(), [dry, white], { type: 'white' })
    expect(result.map((w) => w.id)).toEqual(['white'])
  })

  // 6. beginner_friendly 부스트 — 동일 거리면 입문자용 우선
  it('동일 거리에서 beginner_friendly가 앞선다', () => {
    const plain = makeWine({ id: 'plain', sweetness: 3, body: 3, acidity: 3 })
    const friendly = makeWine({ id: 'friendly', sweetness: 3, body: 3, acidity: 3, beginner_friendly: true })
    const result = recommend(profile(), [plain, friendly])
    expect(result[0].id).toBe('friendly')
  })

  // 7. 부스트가 큰 미스매치를 뒤집지는 않는다
  it('부스트로 단맛 큰 미스매치는 못 뒤집는다', () => {
    const friendlyDry = makeWine({ id: 'fdry', sweetness: 1, beginner_friendly: true })
    const exactMatch = makeWine({ id: 'exact', sweetness: 5, body: 3, acidity: 3 })
    const result = recommend(profile({ taste_sweetness: 5 }), [friendlyDry, exactMatch])
    expect(result[0].id).toBe('exact')
  })

  // 8. 탐험 슬롯: 모험 성향 4+ 이면 마지막 슬롯이 가장 먼 와인
  it('모험 성향 4+ → 마지막 슬롯에 취향과 먼 와인', () => {
    const wines = [
      makeWine({ id: 'a', sweetness: 3, body: 3, acidity: 3 }),
      makeWine({ id: 'b', sweetness: 3, body: 3, acidity: 2 }),
      makeWine({ id: 'c', sweetness: 2, body: 3, acidity: 3 }),
      makeWine({ id: 'far', sweetness: 5, body: 1, acidity: 5 }),
    ]
    const result = recommend(profile({ taste_adventure: 5 }), wines, { count: 3 })
    expect(result[2].id).toBe('far')
  })

  // 9. 모험 성향 낮으면 탐험 슬롯 없음
  it('모험 성향 낮으면 순수 거리순', () => {
    const wines = [
      makeWine({ id: 'a', sweetness: 3, body: 3, acidity: 3 }),
      makeWine({ id: 'b', sweetness: 3, body: 3, acidity: 2 }),
      makeWine({ id: 'c', sweetness: 2, body: 3, acidity: 3 }),
      makeWine({ id: 'far', sweetness: 5, body: 1, acidity: 5 }),
    ]
    const result = recommend(profile({ taste_adventure: 1 }), wines, { count: 3 })
    expect(result.map((w) => w.id)).not.toContain('far')
  })

  // 10. exclude 동작
  it('exclude된 와인은 제외', () => {
    const result = recommend(profile(), [sweet, dry, midWine], { exclude: ['mid'] })
    expect(result.map((w) => w.id)).not.toContain('mid')
  })

  // 11. 가중치 검증: 단맛 미스매치가 산미 미스매치보다 거리 크다
  it('단맛 1점 차가 산미 1점 차보다 멀다', () => {
    const p = profile()
    const offSweet = makeWine({ id: 'os', sweetness: 4, body: 3, acidity: 3 })
    const offAcid = makeWine({ id: 'oa', sweetness: 3, body: 3, acidity: 4 })
    expect(tasteDistance(p, offSweet)).toBeGreaterThan(tasteDistance(p, offAcid))
  })

  // 12. scoreWine 대칭성
  it('거리 0 와인의 score는 부스트만 반영', () => {
    expect(scoreWine(profile(), midWine)).toBe(0)
  })
})

describe('spinRoulette', () => {
  it('조건 내 와인 반환, rng 결정적', () => {
    const wines = [sweet, dry, midWine]
    expect(spinRoulette(wines, {}, () => 0)?.id).toBe('sweet')
    expect(spinRoulette(wines, {}, () => 0.99)?.id).toBe('mid')
  })
  it('조건 불만족 시 null', () => {
    expect(spinRoulette([dry], { budgetMax: 1000 })).toBeNull()
  })
  it('예산/타입 필터 준수', () => {
    const white = makeWine({ id: 'w', type: 'white', avg_price_krw: 15000 })
    const result = spinRoulette([dry, white], { type: 'white', budgetMax: 20000 }, () => 0.5)
    expect(result?.id).toBe('w')
  })
})
