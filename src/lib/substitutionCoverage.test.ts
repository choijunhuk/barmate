import { expect, it } from 'vitest'
import { matchCocktail } from './canMake'
import type { CanMakeContext } from './canMake'
import ingredients from '../data/seed/ingredients.json'
import cocktails from '../data/seed/cocktails.json'
import recipes from '../data/seed/cocktail_ingredients.json'
import substitutions from '../data/seed/substitutions.json'
import type { Cocktail, CocktailIngredient, Ingredient, IngredientSubstitution } from '../types'

const base = {
  ingredients: ingredients as Ingredient[], cocktails: cocktails as Cocktail[],
  recipes: recipes as CocktailIngredient[], substitutions: substitutions as IngredientSubstitution[],
}

function result(id: string, owned: string[]) {
  const ctx: CanMakeContext = { ...base, ownedIngredientIds: new Set(owned) }
  return matchCocktail(base.cocktails.find((c) => c.id === id)!, ctx)
}

it('specific bottles cover generic recipe ingredients across old and imported recipes', () => {
  expect(result('gin-tonic', ['gin-london-dry', 'tonic-water']).status).toBe('ready')
  expect(result('black-russian', ['vodka-premium', 'coffee-liqueur']).status).toBe('ready')
  expect(result('melon-soda', ['melon-liqueur', 'soda-water']).status).toBe('ready')
  expect(result('godfather', ['ba-blended-scotch-whisky', 'amaretto']).status).toBe('ready')
})

it('direction does not let generic tequila fulfill a reposado recipe', () => {
  expect(substitutions.some((s) => s.original_id === 'tequila-reposado' && s.substitute_id === 'ba-tequila')).toBe(false)
})
