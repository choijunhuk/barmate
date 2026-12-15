import type { BarInventoryItem, CocktailIngredient, Ingredient } from '../types'
import type { CocktailMatch } from './canMake'

// Exact counts require measured, directly owned ingredients in every required row.
export function barServings(
  match: CocktailMatch,
  recipes: CocktailIngredient[],
  ingredients: Ingredient[],
  inventory: BarInventoryItem[],
): number | null {
  if (match.missing.length || match.substitutionsUsed.length) return null
  const pantry = new Set(ingredients.filter((i) => i.is_pantry_item).map((i) => i.id))
  const needed = new Map<string, number>()
  for (const row of recipes) {
    if (row.cocktail_id !== match.cocktail.id || row.is_optional || pantry.has(row.ingredient_id)) continue
    if (row.unit !== 'ml' || !Number.isFinite(row.amount) || row.amount <= 0) return null
    needed.set(row.ingredient_id, (needed.get(row.ingredient_id) ?? 0) + row.amount)
  }
  if (!needed.size) return null
  let count = Infinity
  for (const [id, amount] of needed) {
    const owned = inventory.filter((item) => item.ingredient_id === id)
    if (!owned.length || owned.some((item) => !Number.isFinite(item.remaining_ml) || (item.remaining_ml ?? -1) < 0)) return null
    count = Math.min(count, Math.floor(owned.reduce((sum, item) => sum + item.remaining_ml!, 0) / amount))
  }
  return count
}
