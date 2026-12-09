import type { Channel, PriceRecord } from '../../types'
import { CHANNEL_LABEL } from '../price'
import { localDate, type ProductKind, type SeenPrice } from './seenPrices'

// 매대 가격 비교 — "데일리샷보다 5% 싸요 / 롯데마트가 6% 더 싸요".
// 실시간 시세가 아니라 기록된 시세(DB)와 이 기기에 기억한 "내가 본 가격"으로만 비교한다.

// 표준 병 용량. 기록된 시세는 이 용량 기준이라고 본다(코스트코 1L 같은 병은 환산해서 비교).
// 소주 360ml처럼 병이 따로 정해진 상품은 그 상품의 volume_ml이 기준이 된다(CompareInput.refMl).
export const REF_ML: Record<ProductKind, number> = { wine: 750, spirit: 700 }
export const FAIR_PCT = 5 // 최저가보다 이만큼(%)까지 비싸면 "비슷해요"
export const STALE_DAYS = 90 // 이보다 오래된 시세는 "오래됨" 표시(비교에서는 빼지 않는다)

export function toRefPrice(price: number, volumeMl: number | null, refMl: number): number {
  if (volumeMl === null || volumeMl === refMl) return price
  return Math.round((price * refMl) / volumeMl)
}

export interface PricePoint {
  channel: Channel
  price: number // 표준 병 환산가
  date: string // YYYY-MM-DD
  mine: boolean // 내가 본 가격(기기 저장)
  stale: boolean
}

export type Verdict = 'best' | 'fair' | 'pricier' | 'unknown'

export interface ShelfComparison {
  refPrice: number
  refMl: number // 비교 기준 병 용량
  converted: boolean // 용량이 달라 환산했는지
  volumeKnown: boolean // 용량을 읽었는지 — 모르면 화면에서 "용량이 다르면…" 안내
  verdict: Verdict
  cheapest: PricePoint | null // 다른 곳 중 가장 싼 곳
  diffPct: number | null // (지금 가격 − 최저가) / 최저가, 반올림 %
  others: PricePoint[] // 지금 매장 채널을 뺀 채널별 최신 시세, 싼 순
  sameChannel: PricePoint | null // 지금 매장 채널의 기록 시세(참고용)
}

export interface CompareInput {
  price: number // 가격표 가격
  volumeMl: number | null
  kind: ProductKind
  refMl?: number // 이 상품의 기준 병 용량(소주 360ml 등). 없으면 REF_ML[kind]
  here: Channel | null // 지금 있는 매장의 채널. 고르지 않았으면 null
  records: PriceRecord[] // 이 상품의 기록 시세
  seen: SeenPrice[] // 이 상품의 내가 본 가격
  now: Date
}

const DAY_MS = 86_400_000

function daysSince(date: string, now: Date): number {
  const utc = (d: string) => {
    const [y, m, day] = d.slice(0, 10).split('-').map(Number)
    return Date.UTC(y, m - 1, day)
  }
  return Math.max(0, Math.round((utc(localDate(now)) - utc(date)) / DAY_MS))
}

export function compareShelfPrice(input: CompareInput): ShelfComparison {
  const { price, volumeMl, kind, here, records, seen, now } = input
  const refMl = input.refMl ?? REF_ML[kind]
  const point = (channel: Channel, p: number, date: string, mine: boolean): PricePoint => ({
    channel,
    price: p,
    date,
    mine,
    stale: daysSince(date, now) > STALE_DAYS,
  })

  // 채널별 최신 1건. 같은 날이면 내가 본 가격이 이긴다.
  const latest = new Map<Channel, PricePoint>()
  for (const r of records) {
    const date = r.recorded_at.slice(0, 10)
    const cur = latest.get(r.channel)
    if (!cur || date > cur.date) latest.set(r.channel, point(r.channel, r.price_krw, date, false))
  }
  for (const s of seen) {
    const cur = latest.get(s.channel)
    if (!cur || s.seen_at >= cur.date) {
      latest.set(s.channel, point(s.channel, toRefPrice(s.price_krw, s.volume_ml, refMl), s.seen_at, true))
    }
  }

  const sameChannel = here ? (latest.get(here) ?? null) : null
  const others = [...latest.values()].filter((p) => p.channel !== here).sort((a, b) => a.price - b.price)
  const refPrice = toRefPrice(price, volumeMl, refMl)
  const cheapest = others[0] ?? null
  const base = {
    refPrice,
    refMl,
    converted: volumeMl !== null && volumeMl !== refMl,
    volumeKnown: volumeMl !== null,
    others,
    sameChannel,
  }
  if (!cheapest) return { ...base, verdict: 'unknown', cheapest: null, diffPct: null }

  const diffPct = Math.round(((refPrice - cheapest.price) / cheapest.price) * 100) || 0 // -0 → 0
  const verdict: Verdict = refPrice <= cheapest.price ? 'best' : diffPct <= FAIR_PCT ? 'fair' : 'pricier'
  return { ...base, verdict, cheapest, diffPct }
}

export function ageLabel(date: string, now: Date): string {
  const days = daysSince(date, now)
  if (days === 0) return '오늘 기준'
  if (days < 30) return `${days}일 전 기준`
  if (days < 365) return `${Math.floor(days / 30)}개월 전 기준`
  return `${Math.floor(days / 365)}년 전 기준`
}

// 숫자는 읽는 소리로: 영·일·삼·육·칠·팔은 받침 있음, 이·사·오·구는 없음.
const DIGIT_BATCHIM: Record<string, boolean> = {
  '0': true, '1': true, '2': false, '3': true, '4': false,
  '5': false, '6': true, '7': true, '8': true, '9': false,
}

// 마지막 글자에 받침이 있는지 — 조사(과/와, 이/가)를 고른다. 라틴 문자는 받침 없음으로 본다(CU가).
export function hasBatchim(word: string): boolean {
  const last = word.trim().slice(-1)
  if (last === '') return false
  if (last in DIGIT_BATCHIM) return DIGIT_BATCHIM[last]
  const code = last.charCodeAt(0)
  if (code < 0xac00 || code > 0xd7a3) return false
  return (code - 0xac00) % 28 !== 0
}

export const placeLabel = (channel: Channel) => (channel === 'other' ? '다른 매장' : CHANNEL_LABEL[channel])

export function verdictText(c: ShelfComparison): { text: string; tone: 'good' | 'neutral' | 'bad' } {
  if (c.verdict === 'unknown' || !c.cheapest || c.diffPct === null) {
    return { text: '비교할 시세가 없어요', tone: 'neutral' }
  }
  const place = placeLabel(c.cheapest.channel)
  const p = c.refPrice
  const low = c.cheapest.price
  if (c.verdict === 'best') {
    if (p === low) return { text: '기록된 시세 중 최저', tone: 'good' }
    return { text: `${place}보다 ${Math.round(((low - p) / low) * 100)}% 싸요`, tone: 'good' }
  }
  if (c.verdict === 'fair') {
    const plus = c.diffPct > 0 ? ` (+${c.diffPct}%)` : ''
    return { text: `${place}${hasBatchim(place) ? '과' : '와'} 비슷해요${plus}`, tone: 'neutral' }
  }
  const cheaper = Math.round(((p - low) / p) * 100)
  return { text: `${place}${hasBatchim(place) ? '이' : '가'} ${cheaper}% 더 싸요`, tone: 'bad' }
}
