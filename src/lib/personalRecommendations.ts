import type { Cocktail, Spirit, Wine } from '../types'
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

export function personalRecommendations(
  ratings: Ratings,
  wines: Wine[],
  spirits: Spirit[],
  cocktails: Cocktail[],
  count = 3,
): PersonalPick[] {
  const catalog: Beverage[] = [
    ...wines.map((item) => ({ kind: 'wine' as const, item })),
    ...spirits.map((item) => ({ kind: 'spirit' as const, item })),
    ...cocktails.map((item) => ({ kind: 'cocktail' as const, item })),
  ]
  const liked = catalog.filter(({ kind, item }) => (ratings[`${kind}:${item.id}`] ?? 0) >= 4)
  if (liked.length === 0) return []

  const candidates: PersonalPick[] = []
  for (const candidate of catalog) {
    if (ratings[`${candidate.kind}:${candidate.item.id}`]) continue
    let best: PersonalPick | null = null
    for (const anchor of liked) {
      if (anchor.kind !== candidate.kind) continue
      let similarity = -1
      let reason = ''
      if (candidate.kind === 'wine' && anchor.kind === 'wine' && candidate.item.type === anchor.item.type) {
        similarity = 8 + Number(Boolean(candidate.item.country) && candidate.item.country === anchor.item.country)
        if (candidate.item.sweetness !== null && anchor.item.sweetness !== null
          && candidate.item.body !== null && anchor.item.body !== null
          && candidate.item.acidity !== null && anchor.item.acidity !== null) {
          similarity += 4 - Math.abs(candidate.item.sweetness - anchor.item.sweetness) * 2
            - Math.abs(candidate.item.body - anchor.item.body)
            - Math.abs(candidate.item.acidity - anchor.item.acidity)
          reason = `${anchor.item.name_ko}와 종류·맛이 비슷해요`
        } else {
          reason = `${anchor.item.name_ko}와 같은 종류${candidate.item.country === anchor.item.country ? '·산지' : ''}예요`
        }
      } else if (candidate.kind === 'spirit' && anchor.kind === 'spirit'
        && candidate.item.category === anchor.item.category) {
        const sharedNotes = candidate.item.flavor_notes.filter((note) => anchor.item.flavor_notes.includes(note)).length
        similarity = 8 + sharedNotes * 2 + Number(candidate.item.subcategory === anchor.item.subcategory)
        reason = `${anchor.item.name_ko}와 같은 종류${sharedNotes ? '·향' : ''}예요`
      } else if (candidate.kind === 'cocktail' && anchor.kind === 'cocktail'
        && candidate.item.base_spirit_category === anchor.item.base_spirit_category) {
        similarity = 9 + Number(candidate.item.technique === anchor.item.technique)
        reason = `${anchor.item.name_ko}와 같은 베이스예요`
        if (candidate.item.sweetness !== null && anchor.item.sweetness !== null) {
          similarity += 2 - Math.abs(candidate.item.sweetness - anchor.item.sweetness)
          reason = `${anchor.item.name_ko}와 베이스·맛이 비슷해요`
        }
      }
      if (similarity < 0) continue
      const score = similarity + (ratings[`${anchor.kind}:${anchor.item.id}`] - 4) * 2
      if (!best || score > best.score) {
        best = { kind: candidate.kind, id: candidate.item.id, name: candidate.item.name_ko, reason, score }
      }
    }
    if (best) candidates.push(best)
  }

  return candidates.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, 'ko')).slice(0, count)
}
