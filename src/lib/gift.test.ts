import { describe, it, expect } from 'vitest'
import { isFamousBrand, recommendGift, recommendGiftSpirits } from './gift'
import type { Spirit, Wine } from '../types'

const wine = (over: Partial<Wine> & { id: string }): Wine =>
  ({
    type: 'red',
    avg_price_krw: 30000,
    beginner_friendly: false,
    ...over,
  }) as Wine

const spirit = (over: Partial<Spirit> & { id: string }): Spirit =>
  ({
    category: 'whisky',
    avg_price_krw: 80000,
    beginner_friendly: false,
    peat_level: 0,
    ...over,
  }) as Spirit

describe('recommendGift (와인)', () => {
  it('예산 초과·수신자 타입 불일치 제외', () => {
    const wines = [
      wine({ id: 'over-budget', avg_price_krw: 100000 }),
      wine({ id: 'white-1', type: 'white' }), // boss는 red/sparkling만
      wine({ id: 'ok-red' }),
    ]
    const picks = recommendGift(wines, 'boss', 50000)
    expect(picks.map((w) => w.id)).toEqual(['ok-red'])
  })

  it('유명 브랜드가 무명보다 우선', () => {
    const wines = [
      wine({ id: 'unknown-red', avg_price_krw: 40000 }),
      wine({ id: 'montes-alpha-cs', avg_price_krw: 40000 }),
    ]
    expect(isFamousBrand(wines[1])).toBe(true)
    expect(recommendGift(wines, 'boss', 50000)[0].id).toBe('montes-alpha-cs')
  })

  it('예산에 가까울수록 우선 (선물은 예산을 채우는 게 성의)', () => {
    const wines = [
      wine({ id: 'cheap', avg_price_krw: 10000 }),
      wine({ id: 'near-budget', avg_price_krw: 48000 }),
    ]
    expect(recommendGift(wines, 'boss', 50000)[0].id).toBe('near-budget')
  })

  it('최대 3개 반환', () => {
    const wines = Array.from({ length: 6 }, (_, i) => wine({ id: `w${i}` }))
    expect(recommendGift(wines, 'boss', 50000)).toHaveLength(3)
  })
})

describe('recommendGiftSpirits (스피릿)', () => {
  it('상사 선물에 강한 피트(3+)는 감점되어 뒤로', () => {
    const spirits = [
      spirit({ id: 'peaty', peat_level: 4 }),
      spirit({ id: 'smooth', peat_level: 0 }),
    ]
    expect(recommendGiftSpirits(spirits, 'boss', 100000)[0].id).toBe('smooth')
  })

  it('친구 선물엔 피트 감점 없음 — 동점이면 입력 순 유지', () => {
    const spirits = [
      spirit({ id: 'peaty', peat_level: 4 }),
      spirit({ id: 'smooth', peat_level: 0 }),
    ]
    expect(recommendGiftSpirits(spirits, 'friend', 100000)[0].id).toBe('peaty')
  })

  it('수신자 카테고리 필터 (연인=리큐르/진, 위스키 제외)', () => {
    const spirits = [
      spirit({ id: 'whisky-1', category: 'whisky' }),
      spirit({ id: 'liqueur-1', category: 'liqueur' }),
    ]
    expect(recommendGiftSpirits(spirits, 'partner', 100000).map((s) => s.id)).toEqual(['liqueur-1'])
  })
})
