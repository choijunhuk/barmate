import type { BarKind, CellarEntry, Cocktail, Spirit } from '../types'
import { BAR_KINDS, kindForSpiritCategory } from './barPlace'

export interface BarTaste {
  order: BarKind[]
  reason: string
}

// 최근 기록 몇 건까지 취향 계산에 반영할지.
export const TASTE_WINDOW = 30

const KIND_OBJECT: Record<BarKind, string> = {
  wine: '와인을',
  whisky: '위스키·브랜디를',
  cocktail: '칵테일·진·럼 같은 스피릿을',
}

export function entryBarKind(
  entry: CellarEntry,
  spiritById: Map<string, Spirit>,
  cocktailIds: Set<string>,
): BarKind | null {
  if (entry.wine_id) return 'wine'
  if (entry.spirit_id) {
    const spirit = spiritById.get(entry.spirit_id)
    return spirit ? kindForSpiritCategory(spirit.category) : null
  }
  if (entry.cocktail_id) return cocktailIds.has(entry.cocktail_id) ? 'cocktail' : null
  if (entry.custom_wine_name) return 'wine'
  return null
}

function ratingWeight(rating: number): number {
  if (rating >= 4) return 2
  if (rating === 3) return 1
  return 0
}

export function computeBarTaste(
  entries: CellarEntry[],
  spirits: Spirit[],
  cocktails: Cocktail[],
): BarTaste | null {
  const spiritById = new Map(spirits.map((s) => [s.id, s]))
  const cocktailIds = new Set(cocktails.map((c) => c.id))
  const recent = [...entries]
    .sort((a, b) => b.drank_at.localeCompare(a.drank_at))
    .slice(0, TASTE_WINDOW)

  const score: Record<BarKind, number> = { wine: 0, cocktail: 0, whisky: 0 }
  const count: Record<BarKind, number> = { wine: 0, cocktail: 0, whisky: 0 }
  for (const entry of recent) {
    const kind = entryBarKind(entry, spiritById, cocktailIds)
    const weight = ratingWeight(entry.rating)
    if (!kind || weight === 0) continue
    score[kind] += weight
    count[kind] += 1
  }

  // 안정 정렬이라 동점은 BAR_KINDS 순서를 유지한다.
  const order = [...BAR_KINDS].sort((a, b) => score[b] - score[a])
  const top = order[0]
  if (score[top] === 0) return null
  return {
    order,
    reason: `최근 기록에서 ${KIND_OBJECT[top]} 가장 즐겼어요 (${count[top]}잔)`,
  }
}
