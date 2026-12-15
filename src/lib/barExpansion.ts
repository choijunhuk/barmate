import type { Cocktail, Ingredient, IngredientSubstitution } from '../types'
import type { CocktailMatch } from './canMake'

export interface Expansion {
  bottles: Ingredient[]
  cocktails: Cocktail[]
  cost: number | null
}

export function barExpansions(matches: CocktailMatch[], ingredients: Ingredient[], substitutions: IngredientSubstitution[]) {
  const bottles = ingredients.filter((i) => !i.is_pantry_item && (i.type === 'spirit' || i.type === 'liqueur'))
  const bottleIds = new Set(bottles.map((b) => b.id))
  const choices = new Map(bottles.map((b) => [b.id, new Set([b.id])]))
  for (const sub of substitutions) {
    if (sub.quality === 'emergency' || !bottleIds.has(sub.substitute_id)) continue
    if (!choices.has(sub.original_id)) choices.set(sub.original_id, new Set())
    choices.get(sub.original_id)!.add(sub.substitute_id)
  }

  const singles = new Map<string, Set<Cocktail>>()
  const pairs = new Map<string, Set<Cocktail>>()
  const pairKey = (a: string, b: string) => a < b ? a + ':' + b : b + ':' + a
  function add(map: Map<string, Set<Cocktail>>, key: string, drink: Cocktail) {
    if (!map.has(key)) map.set(key, new Set())
    map.get(key)!.add(drink)
  }

  for (const { cocktail, missing, substitutionsUsed } of matches) {
    if (!missing.length || substitutionsUsed.some((s) => s.quality === 'emergency')) continue
    const needs = missing.map(({ ingredient }) => choices.get(ingredient.id))
    // 첫 부족 재료를 채운 뒤 남은 모든 재료를 두 번째 한 병으로 해결해야 한다.
    for (const first of needs[0] ?? []) {
      const rest = needs.filter((options) => !options?.has(first))
      if (!rest.length) add(singles, first, cocktail)
      else for (const second of rest[0] ?? []) {
        if (rest.every((options) => options?.has(second))) add(pairs, pairKey(first, second), cocktail)
      }
    }
  }

  const result: Expansion[] = []
  function offer(items: Ingredient[], drinks: Set<Cocktail>) {
    const cost = items.every((i) => (i.avg_price_krw ?? 0) > 0)
      ? items.reduce((sum, i) => sum + i.avg_price_krw!, 0) : null
    result.push({ bottles: items, cocktails: [...drinks], cost })
  }
  for (const [index, a] of bottles.entries()) {
    const left = singles.get(a.id)
    if (left) offer([a], left)
    for (const b of bottles.slice(index + 1)) {
      const right = singles.get(b.id)
      const both = pairs.get(pairKey(a.id, b.id))
      if (!both && (!left || !right)) continue
      const drinks = new Set([...(left ?? []), ...(right ?? []), ...(both ?? [])])
      if (drinks.size > Math.max(left?.size ?? 0, right?.size ?? 0)) offer([a, b], drinks)
    }
  }
  return result
}
