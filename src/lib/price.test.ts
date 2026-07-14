import { describe, it, expect } from 'vitest'
import { latestByChannel, lowestPrice, priceHistory } from './price'
import type { PriceRecord } from '../types'

const rec = (over: Partial<PriceRecord> & { id: string }): PriceRecord => ({
  wine_id: 'w',
  channel: 'emart',
  price_krw: 10000,
  recorded_at: '2026-07-01',
  is_sale: false,
  note: '',
  ...over,
})

describe('price utils', () => {
  it('채널별 최신 1건, 가격 오름차순', () => {
    const rows = [
      rec({ id: '1', channel: 'emart', price_krw: 12000, recorded_at: '2026-06-01' }),
      rec({ id: '2', channel: 'emart', price_krw: 13000, recorded_at: '2026-07-01' }),
      rec({ id: '3', channel: 'costco', price_krw: 11000, recorded_at: '2026-07-02' }),
    ]
    const latest = latestByChannel(rows)
    expect(latest.map((r) => r.id)).toEqual(['3', '2'])
  })

  it('최저가는 최신 가격 기준', () => {
    const rows = [
      rec({ id: 'old-cheap', channel: 'emart', price_krw: 9000, recorded_at: '2026-05-01' }),
      rec({ id: 'new', channel: 'emart', price_krw: 12000, recorded_at: '2026-07-01' }),
      rec({ id: 'cu', channel: 'cu', price_krw: 13000, recorded_at: '2026-07-01' }),
    ]
    expect(lowestPrice(rows)?.id).toBe('new')
  })

  it('빈 배열 → null', () => {
    expect(lowestPrice([])).toBeNull()
  })

  it('히스토리 날짜순 일자별 최저', () => {
    const rows = [
      rec({ id: '1', recorded_at: '2026-07-02', price_krw: 12000 }),
      rec({ id: '2', recorded_at: '2026-07-01', price_krw: 11000 }),
      rec({ id: '3', recorded_at: '2026-07-02', price_krw: 11500, channel: 'cu' }),
    ]
    expect(priceHistory(rows)).toEqual([
      { date: '2026-07-01', price: 11000 },
      { date: '2026-07-02', price: 11500 },
    ])
  })
})
