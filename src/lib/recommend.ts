import type { UserProfile, Wine, WineType } from '../types'

// 취향 벡터 ↔ 와인 속성 가중 유클리드 거리 기반 추천.
// 가중치: 단맛 > 바디 > 산미 — 초보자는 단맛 미스매치에 가장 민감.
const W_SWEETNESS = 3
const W_BODY = 2
const W_ACIDITY = 1
const BEGINNER_BOOST = 0.6

export type TasteProfile = Pick<
  UserProfile,
  'taste_sweetness' | 'taste_acidity' | 'taste_body' | 'taste_adventure'
>

export function tasteDistance(profile: TasteProfile, wine: Wine): number {
  if (wine.sweetness == null || wine.body == null || wine.acidity == null) return Infinity
  return Math.sqrt(
    W_SWEETNESS * (profile.taste_sweetness - wine.sweetness) ** 2 +
      W_BODY * (profile.taste_body - wine.body) ** 2 +
      W_ACIDITY * (profile.taste_acidity - wine.acidity) ** 2,
  )
}

// 높을수록 좋음. 거리 음수화 + 입문자 친화 부스트.
export function scoreWine(profile: TasteProfile, wine: Wine): number {
  return -tasteDistance(profile, wine) + (wine.beginner_friendly ? BEGINNER_BOOST : 0)
}

export interface RecommendOptions {
  budgetMax?: number // 예산 하드 컷 (KRW). 미지정 시 무제한
  type?: WineType
  count?: number // 기본 5
  exclude?: string[] // 제외할 wine id (이미 보여준 것 등)
}

export function recommend(
  profile: TasteProfile,
  wines: Wine[],
  options: RecommendOptions = {},
): Wine[] {
  const { budgetMax, type, count = 5, exclude = [] } = options
  const excluded = new Set(exclude)

  const pool = wines.filter(
    (w) =>
      !excluded.has(w.id) &&
      w.sweetness != null && w.body != null && w.acidity != null &&
      w.avg_price_krw != null &&
      (budgetMax === undefined || w.avg_price_krw <= budgetMax) &&
      (type === undefined || w.type === type),
  )

  const ranked = [...pool].sort((a, b) => scoreWine(profile, b) - scoreWine(profile, a))
  const picks = ranked.slice(0, count)

  // 모험 성향 4+ → 마지막 슬롯을 "탐험 슬롯"으로: 취향에서 가장 먼 와인 1개
  if (profile.taste_adventure >= 4 && picks.length === count && pool.length > count) {
    const adventurous = [...pool]
      .sort((a, b) => tasteDistance(profile, b) - tasteDistance(profile, a))
      .find((w) => !picks.slice(0, count - 1).some((p) => p.id === w.id))
    if (adventurous) picks[count - 1] = adventurous
  }

  return picks
}

// 오늘의 와인 룰렛 — 조건 내 랜덤 1병. rng 주입으로 테스트 가능.
export function spinRoulette(
  wines: Wine[],
  options: Pick<RecommendOptions, 'budgetMax' | 'type'> = {},
  rng: () => number = Math.random,
): Wine | null {
  const pool = wines.filter(
    (w) =>
      w.avg_price_krw != null &&
      (options.budgetMax === undefined || w.avg_price_krw <= options.budgetMax) &&
      (options.type === undefined || w.type === options.type),
  )
  if (pool.length === 0) return null
  return pool[Math.floor(rng() * pool.length)]
}
