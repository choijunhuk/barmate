import { describe, expect, it } from 'vitest'
import type { PriceRecord } from '../../types'
import { ageLabel, compareShelfPrice, hasBatchim, toRefPrice, verdictText, type CompareInput } from './compare'
import type { SeenPrice } from './seenPrices'

const NOW = new Date('2026-12-06T12:00:00+09:00')

const rec = (channel: PriceRecord['channel'], price: number, date: string): PriceRecord => ({
  id: `${channel}-${date}`,
  wine_id: null,
  spirit_id: 'jw-red',
  channel,
  price_krw: price,
  recorded_at: date,
  is_sale: false,
  note: '',
})

// 시드의 조니워커 레드와 같은 모양
const JW: PriceRecord[] = [
  rec('winenara', 28100, '2026-01-23'),
  rec('lotte', 27300, '2026-05-22'),
  rec('dailyshot', 29400, '2026-05-30'),
  rec('emart', 29300, '2026-06-15'),
  rec('costco', 26500, '2026-07-07'),
]

const input = (extra: Partial<CompareInput>): CompareInput => ({
  price: 30000,
  volumeMl: null,
  kind: 'spirit',
  here: null,
  records: JW,
  seen: [],
  now: NOW,
  ...extra,
})

describe('toRefPrice', () => {
  it('용량이 다르면 표준 병(스피릿 700ml·와인 750ml)으로 환산', () => {
    expect(toRefPrice(36900, 1000, 700)).toBe(25830)
    expect(toRefPrice(19900, 1500, 750)).toBe(9950)
  })
  it('용량을 모르거나 같으면 그대로', () => {
    expect(toRefPrice(36900, null, 700)).toBe(36900)
    expect(toRefPrice(36900, 700, 700)).toBe(36900)
  })
})

describe('compareShelfPrice', () => {
  it('코스트코 1L — 환산가로 비교하고, 지금 매장(코스트코)의 옛 시세는 "다른 곳"에서 뺀다', () => {
    const c = compareShelfPrice(input({ price: 36900, volumeMl: 1000, here: 'costco' }))
    expect(c.refPrice).toBe(25830)
    expect(c.converted).toBe(true)
    expect(c.volumeKnown).toBe(true)
    expect(c.sameChannel).toMatchObject({ channel: 'costco', price: 26500 })
    expect(c.others.map((p) => p.channel)).toEqual(['lotte', 'winenara', 'emart', 'dailyshot'])
    expect(c.cheapest).toMatchObject({ channel: 'lotte', price: 27300 })
    expect(c.diffPct).toBe(-5)
    expect(c.verdict).toBe('best')
    expect(verdictText(c)).toEqual({ text: '롯데마트보다 5% 싸요', tone: 'good' })
  })

  it('매장을 고르지 않으면 모든 채널과 비교한다', () => {
    const c = compareShelfPrice(input({ price: 26500 }))
    expect(c.sameChannel).toBeNull()
    expect(c.cheapest?.channel).toBe('costco')
    expect(c.diffPct).toBe(0)
    expect(c.verdict).toBe('best')
    expect(verdictText(c).text).toBe('기록된 시세 중 최저')
  })

  it('+5%까지는 비슷해요, 넘으면 더 싼 곳을 알려준다 (조사 맞춤)', () => {
    const only = (channel: PriceRecord['channel']) => [rec(channel, 20000, '2026-11-01')]
    const fair = compareShelfPrice(input({ price: 21000, records: only('dailyshot') }))
    expect(fair.verdict).toBe('fair')
    expect(verdictText(fair)).toEqual({ text: '데일리샷과 비슷해요 (+5%)', tone: 'neutral' })

    const pricier = compareShelfPrice(input({ price: 21300, records: only('dailyshot') }))
    expect(pricier.verdict).toBe('pricier')
    expect(verdictText(pricier)).toEqual({ text: '데일리샷이 6% 더 싸요', tone: 'bad' })

    const gs = compareShelfPrice(input({ price: 24000, records: only('gs25') }))
    expect(verdictText(gs).text).toBe('GS25가 17% 더 싸요')
  })

  it('내가 본 가격이 더 최신이면 그 채널 값을 바꾸고, 용량도 환산한다', () => {
    const seen: SeenPrice[] = [
      { kind: 'spirit', id: 'jw-red', channel: 'traders', price_krw: 35000, volume_ml: 1000, seen_at: '2026-12-01' },
      { kind: 'spirit', id: 'jw-red', channel: 'lotte', price_krw: 31000, volume_ml: null, seen_at: '2026-12-02' },
    ]
    const c = compareShelfPrice(input({ price: 30000, seen }))
    const traders = c.others.find((p) => p.channel === 'traders')
    expect(traders).toMatchObject({ price: 24500, mine: true, stale: false })
    expect(c.others.find((p) => p.channel === 'lotte')).toMatchObject({ price: 31000, mine: true })
    expect(c.cheapest?.channel).toBe('traders')
  })

  it('90일이 넘은 시세는 stale로 표시하지만 비교에서 빼지 않는다', () => {
    const c = compareShelfPrice(input({ price: 30000, records: [rec('emart', 29300, '2026-06-15'), rec('cu', 31000, '2026-11-20')] }))
    expect(c.others.find((p) => p.channel === 'emart')?.stale).toBe(true)
    expect(c.others.find((p) => p.channel === 'cu')?.stale).toBe(false)
    expect(c.cheapest?.channel).toBe('emart')
  })

  it('다른 채널 시세가 없으면 unknown', () => {
    const c = compareShelfPrice(input({ price: 30000, records: [rec('costco', 26500, '2026-07-07')], here: 'costco' }))
    expect(c.verdict).toBe('unknown')
    expect(c.cheapest).toBeNull()
    expect(c.diffPct).toBeNull()
    expect(verdictText(c)).toEqual({ text: '비교할 시세가 없어요', tone: 'neutral' })
  })

  it('"기타" 채널은 "다른 매장"으로 말한다', () => {
    const c = compareShelfPrice(input({ price: 30000, records: [rec('other', 20000, '2026-11-01')] }))
    expect(verdictText(c).text).toBe('다른 매장이 33% 더 싸요')
  })
})

describe('ageLabel', () => {
  it('오늘 / N일 전 / N개월 전 / N년 전', () => {
    expect(ageLabel('2026-12-06', NOW)).toBe('오늘 기준')
    expect(ageLabel('2026-12-01', NOW)).toBe('5일 전 기준')
    expect(ageLabel('2026-07-07', NOW)).toBe('5개월 전 기준')
    expect(ageLabel('2025-11-01', NOW)).toBe('1년 전 기준')
  })
})

describe('hasBatchim', () => {
  it('한글 받침, 숫자 읽기', () => {
    expect(hasBatchim('데일리샷')).toBe(true)
    expect(hasBatchim('코스트코')).toBe(false)
    expect(hasBatchim('GS25')).toBe(false)
    expect(hasBatchim('CU')).toBe(false)
    expect(hasBatchim('다른 매장')).toBe(true)
  })
})

describe('상품마다 다른 기준 병 용량', () => {
  const soju = [rec('cu', 1900, '2026-11-01'), rec('emart', 1350, '2026-11-01')]

  it('refMl이 있으면 그 용량이 기준 — 같은 용량이면 환산하지 않는다', () => {
    const c = compareShelfPrice(input({ price: 1500, volumeMl: 360, refMl: 360, records: soju }))
    expect(c).toMatchObject({ refMl: 360, refPrice: 1500, converted: false, verdict: 'pricier' })
    expect(c.cheapest?.channel).toBe('emart')
  })

  it('다른 용량은 상품 기준 용량으로 환산한다 (1.08L → 360ml)', () => {
    expect(compareShelfPrice(input({ price: 5400, volumeMl: 1080, refMl: 360, records: soju }))).toMatchObject({
      refPrice: 1800,
      converted: true,
    })
  })

  it('내가 본 가격도 상품 기준 용량으로 환산한다', () => {
    const seen: SeenPrice[] = [
      { kind: 'spirit', id: 'jw-red', channel: 'traders', price_krw: 3600, volume_ml: 1080, seen_at: '2026-12-01' },
      { kind: 'spirit', id: 'jw-red', channel: 'lotte', price_krw: 1400, volume_ml: null, seen_at: '2026-12-02' },
    ]
    const c = compareShelfPrice(input({ price: 1500, volumeMl: 360, refMl: 360, records: soju, seen }))
    expect(c.others.find((p) => p.channel === 'traders')).toMatchObject({ price: 1200, mine: true })
    expect(c.others.find((p) => p.channel === 'lotte')).toMatchObject({ price: 1400, mine: true })
    expect(c.cheapest?.channel).toBe('traders')
  })

  it('refMl이 없으면 종류별 표준 용량(스피릿 700ml)', () => {
    expect(compareShelfPrice(input({ volumeMl: 700 }))).toMatchObject({ refMl: 700, converted: false })
  })
})
