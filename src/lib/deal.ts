import type { PriceRecord } from '../types'

// 급락 감지 → "지금 특가" 배너. 최신 최저가가 7일 평균 대비 -15% 이상이면 특가.
export const DEAL_DROP_PCT = 15
const DEAL_WINDOW_DAYS = 7

export interface Deal {
  currentLowest: number
  weekAvg: number
  dropPct: number // 양수 = 하락률
}

export function detectDeal(records: PriceRecord[], now: Date): Deal | null {
  if (records.length < 2) return null
  const weekAgo = new Date(now)
  weekAgo.setDate(weekAgo.getDate() - DEAL_WINDOW_DAYS)

  const recent = records.filter((r) => new Date(r.recorded_at) >= weekAgo)
  if (recent.length < 2) return null

  const weekAvg = recent.reduce((s, r) => s + r.price_krw, 0) / recent.length
  // 현재가 = 가장 최근 날짜의 최저가
  const latestDate = recent.reduce((m, r) => (r.recorded_at > m ? r.recorded_at : m), '')
  const currentLowest = Math.min(
    ...recent.filter((r) => r.recorded_at === latestDate).map((r) => r.price_krw),
  )

  const dropPct = Math.round(((weekAvg - currentLowest) / weekAvg) * 100)
  if (dropPct < DEAL_DROP_PCT) return null
  return { currentLowest, weekAvg: Math.round(weekAvg), dropPct }
}

// 여러 와인의 시세에서 특가 상품 추출 (홈 배너용)
export function findDeals(
  pricesByWine: Map<string, PriceRecord[]>,
  now: Date,
): { wineId: string; deal: Deal }[] {
  const deals: { wineId: string; deal: Deal }[] = []
  for (const [wineId, records] of pricesByWine) {
    const deal = detectDeal(records, now)
    if (deal) deals.push({ wineId, deal })
  }
  return deals.sort((a, b) => b.deal.dropPct - a.deal.dropPct)
}
