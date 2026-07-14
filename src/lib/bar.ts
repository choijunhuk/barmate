import type { BarInventoryItem, Cocktail, CocktailIngredient, Ingredient } from '../types'

// 홈바 재료 오픈 타이머 + 소모 임박 제안

export function ingredientDaysLeft(
  item: BarInventoryItem,
  ingredient: Ingredient | undefined,
  today: Date,
): number | null {
  if (!item.opened_at || !ingredient?.shelf_life_after_open_days) return null
  const opened = new Date(item.opened_at + 'T00:00:00')
  const deadline = new Date(opened)
  deadline.setDate(deadline.getDate() + ingredient.shelf_life_after_open_days)
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  return Math.round((deadline.getTime() - t.getTime()) / 86400000)
}

export interface ExpiringItem {
  item: BarInventoryItem
  ingredient: Ingredient
  daysLeft: number
}

// 소모 임박 재료 (기한 지난 것 포함, 가까운 순)
export function expiringItems(
  inventory: BarInventoryItem[],
  ingredients: Ingredient[],
  today: Date,
  withinDays = 5,
): ExpiringItem[] {
  const byId = new Map(ingredients.map((i) => [i.id, i]))
  return inventory
    .flatMap((item) => {
      const ingredient = byId.get(item.ingredient_id)
      const daysLeft = ingredientDaysLeft(item, ingredient, today)
      return ingredient && daysLeft !== null && daysLeft <= withinDays
        ? [{ item, ingredient, daysLeft }]
        : []
    })
    .sort((a, b) => a.daysLeft - b.daysLeft)
}

// "이거 상하기 전에 이 칵테일 어때요?" — 해당 재료를 쓰는 칵테일
export function cocktailsUsingIngredient(
  ingredientId: string,
  recipes: CocktailIngredient[],
  cocktails: Cocktail[],
): Cocktail[] {
  const ids = new Set(
    recipes.filter((r) => r.ingredient_id === ingredientId).map((r) => r.cocktail_id),
  )
  return cocktails.filter((c) => ids.has(c.id))
}
