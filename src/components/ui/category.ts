import type { SpiritCategory, WineType } from '../../types'

// 바의 색 스펙트럼 — 카테고리별 고유 액센트(hex). 인라인 style로 안전하게 사용.
export const WINE_CAT_COLOR: Record<WineType, string> = {
  red: '#9e2f3b',
  white: '#c99a3a',
  sparkling: '#b89a4a',
  dessert: '#8a4436',
  rose: '#d07f8b',
}

export const SPIRIT_CAT_COLOR: Record<SpiritCategory, string> = {
  whisky: '#b3781a',
  gin: '#1f9e87',
  rum: '#a3651a',
  vodka: '#6b8fb0',
  tequila: '#c99a3a',
  liqueur: '#b8434f',
  brandy: '#8a4436',
  soju_premium: '#6b8f7a',
  traditional: '#a08a5c',
  other: '#7d7060',
}

export const COCKTAIL_COLOR = '#1f9e87'

// 카테고리 도트 — 리스트 좌측 액센트 바/점에 사용
export function dotStyle(color: string) {
  return { backgroundColor: color } as const
}

// 은은한 틴트 배경 + 액센트 텍스트. 텍스트는 --ink 쪽으로 당겨 라이트/다크 모두 AA 확보.
export function tintStyle(color: string) {
  return {
    backgroundColor: `color-mix(in srgb, ${color} 16%, transparent)`,
    color: `color-mix(in srgb, ${color}, var(--ink) 42%)`,
  } as const
}
