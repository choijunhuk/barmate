import type { Channel, PriceRecord } from '../types'

export const CHANNEL_LABEL: Record<Channel, string> = {
  emart: '이마트',
  costco: '코스트코',
  dailyshot: '데일리샷',
  winenara: '와인나라',
  cu: 'CU',
  gs25: 'GS25',
  lotte: '롯데마트',
  traders: '이마트 트레이더스',
  other: '기타',
}

// 채널별 최신 가격 1건씩
export function latestByChannel(records: PriceRecord[]): PriceRecord[] {
  const latest = new Map<Channel, PriceRecord>()
  for (const r of records) {
    const cur = latest.get(r.channel)
    if (!cur || r.recorded_at > cur.recorded_at) latest.set(r.channel, r)
  }
  return [...latest.values()].sort((a, b) => a.price_krw - b.price_krw)
}

export function lowestPrice(records: PriceRecord[]): PriceRecord | null {
  const latest = latestByChannel(records)
  return latest[0] ?? null
}

// 히스토리 차트용: 날짜순 (일자별 최저가)
export function priceHistory(records: PriceRecord[]): { date: string; price: number }[] {
  const byDate = new Map<string, number>()
  for (const r of records) {
    const cur = byDate.get(r.recorded_at)
    if (cur === undefined || r.price_krw < cur) byDate.set(r.recorded_at, r.price_krw)
  }
  return [...byDate.entries()]
    .map(([date, price]) => ({ date, price }))
    .sort((a, b) => a.date.localeCompare(b.date))
}
