import { describe, it, expect } from 'vitest'
import { detectDeal, findDeals } from './deal'
import type { PriceRecord } from '../types'

const NOW = new Date('2026-07-15T12:00:00+09:00')

const rec = (over: Partial<PriceRecord> & { id: string }): PriceRecord => ({
  wine_id: 'w',
  channel: 'emart',
  price_krw: 10000,
  recorded_at: '2026-07-14',
  is_sale: false,
  note: '',
  ...over,
})

describe('detectDeal', () => {
  it('7일 평균 대비 15% 이상 하락이면 특가', () => {
    const rows = [
      rec({ id: '1', price_krw: 20000, recorded_at: '2026-07-10' }),
      rec({ id: '2', price_krw: 20000, recorded_at: '2026-07-12' }),
      rec({ id: '3', price_krw: 14000, recorded_at: '2026-07-14' }), // 평균 18000 대비 -22%
    ]
    const deal = detectDeal(rows, NOW)
    expect(deal).not.toBeNull()
    expect(deal!.currentLowest).toBe(14000)
    expect(deal!.dropPct).toBeGreaterThanOrEqual(15)
  })

  it('하락률 15% 미만이면 null', () => {
    const rows = [
      rec({ id: '1', price_krw: 20000, recorded_at: '2026-07-10' }),
      rec({ id: '2', price_krw: 19000, recorded_at: '2026-07-14' }),
    ]
    expect(detectDeal(rows, NOW)).toBeNull()
  })

  it('윈도(7일) 밖 기록은 무시 — 옛 고가로 인한 착시 특가 방지', () => {
    const rows = [
      rec({ id: 'old', price_krw: 40000, recorded_at: '2026-06-01' }), // 윈도 밖
      rec({ id: '1', price_krw: 15000, recorded_at: '2026-07-13' }),
      rec({ id: '2', price_krw: 15000, recorded_at: '2026-07-14' }),
    ]
    expect(detectDeal(rows, NOW)).toBeNull()
  })

  it('윈도 내 기록 2건 미만이면 null', () => {
    expect(detectDeal([rec({ id: '1' })], NOW)).toBeNull()
    expect(
      detectDeal(
        [
          rec({ id: '1', recorded_at: '2026-06-01' }),
          rec({ id: '2', recorded_at: '2026-07-14' }),
        ],
        NOW,
      ),
    ).toBeNull()
  })

  it('현재가는 최신 날짜의 최저가', () => {
    const rows = [
      rec({ id: '1', price_krw: 30000, recorded_at: '2026-07-10' }),
      rec({ id: '2', channel: 'costco', price_krw: 18000, recorded_at: '2026-07-14' }),
      rec({ id: '3', channel: 'emart', price_krw: 22000, recorded_at: '2026-07-14' }),
    ]
    expect(detectDeal(rows, NOW)!.currentLowest).toBe(18000)
  })
})

describe('findDeals', () => {
  it('하락률 내림차순 정렬', () => {
    const mk = (latest: number) => [
      rec({ id: 'a', price_krw: 20000, recorded_at: '2026-07-10' }),
      rec({ id: 'b', price_krw: latest, recorded_at: '2026-07-14' }),
    ]
    const map = new Map([
      ['w-small', mk(12000)], // 평균 16000 대비 -25%
      ['w-big', mk(6000)], // 평균 13000 대비 -54%
    ])
    const deals = findDeals(map, NOW)
    expect(deals.map((d) => d.wineId)).toEqual(['w-big', 'w-small'])
  })

  it('특가 없으면 빈 배열', () => {
    expect(findDeals(new Map([['w', [rec({ id: '1' })]]]), NOW)).toEqual([])
  })
})
