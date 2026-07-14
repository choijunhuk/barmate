import type { FoodCategory, Pairing, Wine } from '../types'

// 2단계 페어링: specific(특정 와인, 4점+) 상단 / category(타입 전반) 하단.

export interface FoodPairingResult {
  specific: { pairing: Pairing; wine: Wine }[]
  category: Pairing[]
}

export function findPairingsForFood(
  pairings: Pairing[],
  wines: Wine[],
  query: string,
): FoodPairingResult {
  const q = query.trim()
  if (!q) return { specific: [], category: [] }
  const wineById = new Map(wines.map((w) => [w.id, w]))

  const matched = pairings.filter(
    (p) => p.food_name_ko.includes(q) || p.food_category === q,
  )

  const specific = matched
    .filter((p) => p.match_level === 'specific' && p.wine_id && wineById.has(p.wine_id))
    .sort((a, b) => b.match_score - a.match_score)
    .map((p) => ({ pairing: p, wine: wineById.get(p.wine_id!)! }))

  const category = matched
    .filter((p) => p.match_level === 'category')
    .sort((a, b) => b.match_score - a.match_score)

  return { specific, category }
}

export function findFoodsForWine(pairings: Pairing[], wine: Wine): Pairing[] {
  const specific = pairings.filter((p) => p.match_level === 'specific' && p.wine_id === wine.id)
  const category = pairings.filter(
    (p) => p.match_level === 'category' && p.wine_type === wine.type,
  )
  // specific 우선, 각각 점수 내림차순
  const byScore = (a: Pairing, b: Pairing) => b.match_score - a.match_score
  return [...specific.sort(byScore), ...category.sort(byScore)]
}

export function listFoodCategories(pairings: Pairing[]): FoodCategory[] {
  return [...new Set(pairings.map((p) => p.food_category))]
}

// 자동완성용 음식명 목록
export function listFoodNames(pairings: Pairing[]): string[] {
  return [...new Set(pairings.map((p) => p.food_name_ko))]
}
