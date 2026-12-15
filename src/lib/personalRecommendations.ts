import type { CellarEntry, Cocktail, Spirit, Wine } from '../types'
import type { RatedKind, Ratings } from '../stores/useRatingStore'

type Beverage =
  | { kind: 'wine'; item: Wine }
  | { kind: 'spirit'; item: Spirit }
  | { kind: 'cocktail'; item: Cocktail }

export interface PersonalPick {
  kind: RatedKind
  id: string
  name: string
  reason: string
  score: number
}

function similarity(candidate: Beverage, anchor: Beverage): number | null {
  if (candidate.kind !== anchor.kind) return null
  if (candidate.kind === 'wine' && anchor.kind === 'wine') {
    if (candidate.item.type !== anchor.item.type) return null
    let score = 8 + Number(Boolean(candidate.item.country) && candidate.item.country === anchor.item.country)
    if (candidate.item.sweetness != null && anchor.item.sweetness != null &&
      candidate.item.body != null && anchor.item.body != null &&
      candidate.item.acidity != null && anchor.item.acidity != null) {
      score += 4 - Math.abs(candidate.item.sweetness - anchor.item.sweetness) * 2
        - Math.abs(candidate.item.body - anchor.item.body)
        - Math.abs(candidate.item.acidity - anchor.item.acidity)
    }
    return score
  }
  if (candidate.kind === 'spirit' && anchor.kind === 'spirit') {
    if (candidate.item.category !== anchor.item.category) return null
    const shared = candidate.item.flavor_notes.filter((note) => anchor.item.flavor_notes.includes(note)).length
    return 8 + shared * 2 + Number(candidate.item.subcategory === anchor.item.subcategory)
  }
  if (candidate.kind === 'cocktail' && anchor.kind === 'cocktail') {
    if (candidate.item.base_spirit_category !== anchor.item.base_spirit_category) return null
    return 9 + Number(candidate.item.technique === anchor.item.technique) +
      (candidate.item.sweetness != null && anchor.item.sweetness != null
        ? 2 - Math.abs(candidate.item.sweetness - anchor.item.sweetness) : 0)
  }
  return null
}

function descriptors({ kind, item }: Beverage): string[] {
  if (kind === 'wine') return [item.country, item.region, ...item.grape_varieties]
  if (kind === 'spirit') return [item.country, item.subcategory, ...item.flavor_notes]
  return [item.base_spirit_category, item.technique]
}

export function personalRecommendations(
  ratings: Ratings,
  wines: Wine[],
  spirits: Spirit[],
  cocktails: Cocktail[],
  count = 3,
  entries: CellarEntry[] = [],
): PersonalPick[] {
  const catalog: Beverage[] = [
    ...wines.map((item) => ({ kind: 'wine' as const, item })),
    ...spirits.map((item) => ({ kind: 'spirit' as const, item })),
    ...cocktails.map((item) => ({ kind: 'cocktail' as const, item })),
  ]
  const diaryScores = new Map<string, { total: number; count: number }>()
  const reviewTags = new Map<string, Set<string>>()
  for (const entry of entries) {
    const key = entry.wine_id ? `wine:${entry.wine_id}`
      : entry.spirit_id ? `spirit:${entry.spirit_id}`
      : entry.cocktail_id ? `cocktail:${entry.cocktail_id}` : null
    if (!key || entry.rating < 1 || entry.rating > 5) continue
    const previous = diaryScores.get(key) ?? { total: 0, count: 0 }
    diaryScores.set(key, { total: previous.total + entry.rating, count: previous.count + 1 })
    if (entry.rating >= 4) {
      const tags = reviewTags.get(key) ?? new Set<string>()
      for (const tag of entry.tags ?? []) if (tag.trim()) tags.add(tag.trim().toLocaleLowerCase())
      reviewTags.set(key, tags)
    }
  }
  const score = ({ kind, item }: Beverage) => {
    const key = `${kind}:${item.id}`
    const diary = diaryScores.get(key)
    return ratings[key] ?? (diary ? diary.total / diary.count : undefined)
  }
  const liked = catalog.filter((beverage) => (score(beverage) ?? 0) >= 4)
  if (!liked.length) return []
  const disliked = catalog.filter((beverage) => (score(beverage) ?? 6) <= 2)

  return catalog.flatMap((candidate): PersonalPick[] => {
    if (score(candidate) !== undefined) return []
    let best: { anchor: Beverage; score: number } | null = null
    for (const anchor of liked) {
      const match = similarity(candidate, anchor)
      if (match === null) continue
      const tags = reviewTags.get(`${anchor.kind}:${anchor.item.id}`)
      const shared = descriptors(candidate).filter((value) => value && tags?.has(value.toLocaleLowerCase()))
      const value = match + ((score(anchor) ?? 4) - 4) * 2 + Math.min(shared.length, 2)
      if (!best || value > best.score) best = { anchor, score: value }
    }
    if (!best) return []
    const { anchor } = best
    const negative = disliked.reduce((penalty, item) => {
      const match = similarity(candidate, item)
      return match === null ? penalty : Math.max(penalty, match)
    }, 0)
    const finalScore = best.score - negative
    if (finalScore <= 0) return []
    const source = ratings[`${anchor.kind}:${anchor.item.id}`] === undefined ? '마신 기록' : '별점'
    const tags = reviewTags.get(`${anchor.kind}:${anchor.item.id}`)
    const shared = descriptors(candidate).find((value) => value && tags?.has(value.toLocaleLowerCase()))
    return [{ kind: candidate.kind, id: candidate.item.id, name: candidate.item.name_ko,
      reason: shared ? `${anchor.item.name_ko} ${source}의 #${shared} 태그와 잘 맞아요` : `${anchor.item.name_ko} ${source}과 비슷해요`, score: finalScore }]
  }).sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, 'ko')).slice(0, count)
}
