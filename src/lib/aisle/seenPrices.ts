import type { Channel } from '../../types'
import { CHANNEL_LABEL } from '../price'

// "내가 본 가격" — 매대 스캔에서 사용자가 직접 찍은 가격표 가격을 이 기기에만 기억한다.
// 다음 스캔(다른 매장)에서 비교에 함께 쓴다. 위치·매장 지점·사진은 저장하지 않는다(채널 종류만).
// 서버·analytics로 보내지 않는다.

export type ProductKind = 'wine' | 'spirit'

export interface SeenPrice {
  kind: ProductKind
  id: string
  channel: Channel
  price_krw: number
  volume_ml: number | null
  seen_at: string // YYYY-MM-DD (기기 시간대)
}

export const SEEN_KEY = 'winemate.seenPrices'
export const SEEN_LIMIT = 300
export const SEEN_TTL_DAYS = 365

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

export function localDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function cutoffDate(now: Date): string {
  const d = new Date(now)
  d.setDate(d.getDate() - SEEN_TTL_DAYS)
  return localDate(d)
}

const intIn = (v: unknown, min: number, max: number) =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max

// 저장소 내용은 믿지 않는다(다른 버전·수동 편집) — 모양이 맞는 것만 쓴다.
export function isSeenPrice(v: unknown): v is SeenPrice {
  if (typeof v !== 'object' || v === null) return false
  const r = v as Record<string, unknown>
  return (
    (r.kind === 'wine' || r.kind === 'spirit') &&
    typeof r.id === 'string' &&
    r.id !== '' &&
    typeof r.channel === 'string' &&
    Object.hasOwn(CHANNEL_LABEL, r.channel) &&
    intIn(r.price_krw, 1000, 5_000_000) &&
    (r.volume_ml === null || intIn(r.volume_ml, 50, 5000)) &&
    typeof r.seen_at === 'string' &&
    DATE_RE.test(r.seen_at)
  )
}

const keyOf = (s: Pick<SeenPrice, 'kind' | 'id' | 'channel'>) => `${s.kind}:${s.id}:${s.channel}`

export function loadSeenPrices(now: Date = new Date()): SeenPrice[] {
  let raw: unknown
  try {
    raw = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]')
  } catch {
    return []
  }
  if (!Array.isArray(raw)) return []
  const cutoff = cutoffDate(now)
  return raw.filter(isSeenPrice).filter((s) => s.seen_at >= cutoff)
}

// 새 가격이 앞에 온다. 같은 (상품, 채널)은 새 것으로 바꾸고, 넘치면 오래된 것부터 버린다.
export function rememberSeenPrices(list: SeenPrice[], now: Date = new Date()): void {
  if (list.length === 0) return
  const fresh = new Map<string, SeenPrice>()
  for (const s of list) fresh.set(keyOf(s), s)
  const kept = loadSeenPrices(now).filter((s) => !fresh.has(keyOf(s)))
  const merged = [...fresh.values(), ...kept]
    .sort((a, b) => (a.seen_at < b.seen_at ? 1 : a.seen_at > b.seen_at ? -1 : 0)) // 안정 정렬: 같은 날이면 새 것이 앞
    .slice(0, SEEN_LIMIT)
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(merged))
  } catch {
    // 저장하지 못해도 지금 화면의 비교에는 영향이 없다
  }
}

export function clearSeenPrices(): void {
  try {
    localStorage.removeItem(SEEN_KEY)
  } catch {
    // 저장소를 쓸 수 없으면 지울 것도 없다
  }
}
