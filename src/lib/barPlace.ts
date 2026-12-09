import type { BarKind, BarPlace, SpiritCategory } from '../types'

// 동점·폴백 순서를 겸한다.
export const BAR_KINDS: readonly BarKind[] = ['wine', 'cocktail', 'whisky']

export const BAR_KIND_LABEL: Record<BarKind, string> = {
  wine: '와인바',
  cocktail: '칵테일바',
  whisky: '위스키바',
}

export function parseBarKind(value: string | null): BarKind | null {
  return BAR_KINDS.find((k) => k === value) ?? null
}

const KAKAO_PLACE_URL = /^https?:\/\/place\.map\.kakao\.com\//

export function isKakaoPlaceUrl(url: unknown): url is string {
  return typeof url === 'string' && KAKAO_PLACE_URL.test(url)
}

function isNonEmptyString(v: unknown): v is string {
  return typeof v === 'string' && v.length > 0
}

export function isBarPlace(value: unknown): value is BarPlace {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const v = value as Record<string, unknown>
  return (
    isNonEmptyString(v.kakao_id) &&
    isNonEmptyString(v.name) &&
    typeof v.address === 'string' &&
    Number.isFinite(v.lat) &&
    Number.isFinite(v.lng) &&
    typeof v.kind === 'string' &&
    parseBarKind(v.kind) !== null &&
    isKakaoPlaceUrl(v.place_url)
  )
}

// 전통주는 맞는 바 종류가 없다 — 막걸리를 칵테일 바로 보내지 않도록 null(링크를 숨긴다)
export function kindForSpiritCategory(category: SpiritCategory): BarKind | null {
  if (category === 'traditional') return null
  return category === 'whisky' || category === 'brandy' ? 'whisky' : 'cocktail'
}
