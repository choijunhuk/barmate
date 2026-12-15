import { expect, it } from 'vitest'
import type { BarInventoryItem, Cocktail, CocktailIngredient, Ingredient } from '../types'
import type { CocktailMatch } from './canMake'
import { barServings } from './barServings'

const cocktail = { id: 'drink' } as Cocktail
const match = { cocktail, missing: [], substitutionsUsed: [], status: 'ready' } as CocktailMatch
const ingredient = (id: string, is_pantry_item = false) => ({ id, is_pantry_item }) as Ingredient
const row = (id: string, amount: number, unit: CocktailIngredient['unit'] = 'ml', is_optional = false) =>
  ({ cocktail_id: 'drink', ingredient_id: id, amount, unit, is_optional }) as CocktailIngredient
const bottle = (id: string, remaining_ml?: number | null) =>
  ({ ingredient_id: id, remaining_ml }) as BarInventoryItem

it('uses the limiting ingredient and adds duplicate measured bottles', () => {
  expect(barServings(match, [row('vodka', 45), row('juice', 90)], [ingredient('vodka'), ingredient('juice')],
    [bottle('vodka', 100), bottle('vodka', 80), bottle('juice', 270)])).toBe(3)
  expect(barServings(match, [row('vodka', 45), row('vodka', 15)], [ingredient('vodka')],
    [bottle('vodka', 119)])).toBe(1)
})

it('returns an unknown count for unmeasured, missing, substituted or non-ml ingredients', () => {
  const base = [row('vodka', 45)]
  const ingredients = [ingredient('vodka')]
  expect(barServings(match, base, ingredients, [bottle('vodka')])).toBeNull()
  expect(barServings(match, base, ingredients, [bottle('vodka', 45), bottle('vodka')])).toBeNull()
  expect(barServings({ ...match, missing: [{}] as CocktailMatch['missing'] }, base, ingredients, [bottle('vodka', 45)])).toBeNull()
  expect(barServings({ ...match, substitutionsUsed: [{}] as CocktailMatch['substitutionsUsed'] }, base, ingredients, [bottle('vodka', 45)])).toBeNull()
  expect(barServings(match, [...base, row('lime', 1, 'piece')], [...ingredients, ingredient('lime')],
    [bottle('vodka', 45), bottle('lime', 20)])).toBeNull()
  expect(barServings(match, [...base, row('salt', 1, 'piece')], [...ingredients, ingredient('salt', true)],
    [bottle('vodka', 45)])).toBe(1)
})

it('shows zero when a measured bottle is empty', () => {
  expect(barServings(match, [row('vodka', 45)], [ingredient('vodka')], [bottle('vodka', 0)])).toBe(0)
})
