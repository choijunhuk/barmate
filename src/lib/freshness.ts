import type { PriceRecord } from '../types'

// 데이터 신선도 — "○시간 전 기준" 표시 + 48시간 초과 stale 판정
export const STALE_HOURS = 48

export interface Freshness {
  hoursAgo: number
  label: string
  stale: boolean
}

export function freshnessOf(record: PriceRecord | { recorded_at: string }, now: Date): Freshness {
  const recorded = new Date(record.recorded_at + (record.recorded_at.length <= 10 ? 'T12:00:00' : ''))
  const hoursAgo = Math.max(0, Math.floor((now.getTime() - recorded.getTime()) / 3600000))
  const stale = hoursAgo >= STALE_HOURS
  let label: string
  if (hoursAgo < 1) label = '방금 기준'
  else if (hoursAgo < 24) label = `${hoursAgo}시간 전 기준`
  else label = `${Math.floor(hoursAgo / 24)}일 전 기준`
  return { hoursAgo, label, stale }
}

// 여러 레코드 중 가장 최신 기준
export function latestFreshness(records: PriceRecord[], now: Date): Freshness | null {
  if (records.length === 0) return null
  const latest = records.reduce((a, b) => (a.recorded_at > b.recorded_at ? a : b))
  return freshnessOf(latest, now)
}
