import type { UserProfile } from '../types'
import type { TasteProfile } from './recommend'

// 취향 공유: 취향 수치 4개 + 예산만 인코딩 (다이어리 등 개인 데이터 절대 미포함)
export interface SharedTaste {
  s: number // sweetness
  a: number // acidity
  b: number // body
  v: number // adventure
}

export function encodeProfile(profile: UserProfile): string {
  const payload: SharedTaste = {
    s: profile.taste_sweetness,
    a: profile.taste_acidity,
    b: profile.taste_body,
    v: profile.taste_adventure,
  }
  return btoa(JSON.stringify(payload)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function decodeProfile(code: string): TasteProfile | null {
  try {
    const json = atob(code.replace(/-/g, '+').replace(/_/g, '/'))
    const p = JSON.parse(json) as SharedTaste
    const valid = (n: unknown) => typeof n === 'number' && n >= 1 && n <= 5
    if (!valid(p.s) || !valid(p.a) || !valid(p.b) || !valid(p.v)) return null
    return {
      taste_sweetness: p.s,
      taste_acidity: p.a,
      taste_body: p.b,
      taste_adventure: p.v,
    }
  } catch {
    return null
  }
}

// 궁합 %: 취향 벡터 거리 기반 (최대 거리 = 각 축 4점 차)
export function compatibility(a: TasteProfile, b: TasteProfile): number {
  const d =
    Math.abs(a.taste_sweetness - b.taste_sweetness) +
    Math.abs(a.taste_acidity - b.taste_acidity) +
    Math.abs(a.taste_body - b.taste_body) +
    Math.abs(a.taste_adventure - b.taste_adventure)
  return Math.round(100 - (d / 16) * 100)
}

// 둘 다 좋아할 와인용 중간 취향
export function midpointTaste(a: TasteProfile, b: TasteProfile): TasteProfile {
  const mid = (x: number, y: number) => Math.round((x + y) / 2)
  return {
    taste_sweetness: mid(a.taste_sweetness, b.taste_sweetness),
    taste_acidity: mid(a.taste_acidity, b.taste_acidity),
    taste_body: mid(a.taste_body, b.taste_body),
    taste_adventure: mid(a.taste_adventure, b.taste_adventure),
  }
}
