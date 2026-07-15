import { describe, it, expect } from 'vitest'
import { freshnessOf, latestFreshness, STALE_HOURS } from './freshness'
import { detectDeal, findDeals, DEAL_DROP_PCT } from './deal'
import type { PriceRecord } from '../types'

const rec = (price: number, date: string): PriceRecord => ({
  id: `${price}-${date}`,
  wine_id: 'w',
  channel: 'emart',
  price_krw: price,
  recorded_at: date,
  is_sale: false,
  note: '',
})

describe('freshness', () => {
  const now = new Date('2026-07-15T12:00:00')
  it('당일 → 시간 단위 라벨', () => {
    const f = freshnessOf(rec(1000, '2026-07-15'), now) // 정오 기준 = 0시간
    expect(f.hoursAgo).toBe(0)
    expect(f.label).toBe('방금 기준')
    expect(f.stale).toBe(false)
  })
  it('2일 전 → stale + 일 단위', () => {
    const f = freshnessOf(rec(1000, '2026-07-13'), now)
    expect(f.hoursAgo).toBeGreaterThanOrEqual(STALE_HOURS)
    expect(f.stale).toBe(true)
    expect(f.label).toContain('일 전')
  })
  it('latestFreshness는 최신 레코드 기준', () => {
    const f = latestFreshness([rec(1, '2026-07-01'), rec(2, '2026-07-14')], now)
    expect(f?.stale).toBe(false)
  })
  it('빈 배열 → null', () => {
    expect(latestFreshness([], now)).toBeNull()
  })
})

describe('detectDeal (지금 특가)', () => {
  const now = new Date('2026-07-15T12:00:00')
  it('7일 평균 대비 -15%+ → 특가', () => {
    const d = detectDeal(
      [
        rec(50000, '2026-07-10'),
        rec(50000, '2026-07-11'),
        rec(50000, '2026-07-12'),
        rec(40000, '2026-07-15'), // -20%
      ],
      now,
    )
    expect(d).not.toBeNull()
    expect(d!.dropPct).toBeGreaterThanOrEqual(DEAL_DROP_PCT)
    expect(d!.currentLowest).toBe(40000)
  })
  it('하락폭 작으면 null', () => {
    expect(detectDeal([rec(50000, '2026-07-12'), rec(48000, '2026-07-15')], now)).toBeNull()
  })
  it('7일 밖 데이터는 평균에서 제외', () => {
    const d = detectDeal([rec(99999, '2026-06-01'), rec(50000, '2026-07-12'), rec(42000, '2026-07-15')], now)
    // 6월 데이터 제외 → 평균 46000, 현재 42000 → -8.7% → null (특가 아님)
    expect(d).toBeNull()
  })
  it('findDeals는 하락률 내림차순', () => {
    const map = new Map([
      ['a', [rec(10000, '2026-07-12'), rec(9000, '2026-07-15')]], // -10%
      ['b', [rec(50000, '2026-07-12'), rec(50000, '2026-07-13'), rec(35000, '2026-07-15')]], // 큰 하락
    ])
    const deals = findDeals(map, now)
    expect(deals[0].wineId).toBe('b')
  })
})
