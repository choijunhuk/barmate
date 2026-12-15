import type { Cocktail, CocktailIngredient, Ingredient, Spirit, Wine } from '../types'
import { ingredientTerms } from './barNames'
import { SPIRIT_CATEGORY_LABEL } from './spirit'

// 통합 검색 — 와인·스피릿·칵테일 (로컬 모드에서 beverages 뷰와 동등한 클라이언트 구현)
export interface BeverageHit {
  kind: 'wine' | 'spirit' | 'cocktail'
  id: string
  name_ko: string
  name_en: string
  sub: string
}

function normalize(value: string): string {
  return value.replace(/리큐어/g, '리큐르').replace(/메론/g, '멜론').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
}

// 이름과 부가 정보의 일치 위치를 점수로 반환해 제품명이 재료명보다 먼저 보이게 한다.
export function searchScore(query: string, name: string, alias = '', details = ''): number | null {
  const q = normalize(query)
  if (!q) return null
  const primary = normalize(name)
  const secondary = normalize(alias)
  const extra = normalize(details)
  const terms = q.split(' ')
  const combined = `${primary} ${secondary} ${extra}`
  if (!terms.every((term) => combined.includes(term) || combined.replaceAll(' ', '').includes(term))) return null
  if (primary === q || secondary === q) return 0
  if (primary.startsWith(q) || secondary.startsWith(q)) return 1
  if (primary.includes(q) || secondary.includes(q)) return 2
  return 3
}

export function recipeSearchNames(ingredients: Ingredient[], recipes: CocktailIngredient[]) {
  const ingredientNames = new Map(ingredients.map((ingredient) => [ingredient.id, ingredientTerms(ingredient).join(' ')]))
  const recipeNames = new Map<string, string[]>()
  for (const recipe of recipes) {
    const name = ingredientNames.get(recipe.ingredient_id)
    if (!name) continue
    const names = recipeNames.get(recipe.cocktail_id) ?? []
    names.push(name)
    recipeNames.set(recipe.cocktail_id, names)
  }

  return recipeNames
}

export function searchBeverages(
  query: string,
  wines: Wine[],
  spirits: Spirit[],
  cocktails: Cocktail[],
  limit = 10,
  ingredients: Ingredient[] = [],
  recipes: CocktailIngredient[] = [],
): BeverageHit[] {
  if (!query.trim()) return []

  const recipeNames = recipeSearchNames(ingredients, recipes)

  const scored = [
    ...wines.map((wine) => ({
      score: searchScore(query, wine.name_ko, wine.name_en, `${wine.country} ${wine.region} ${wine.grape_varieties?.join(' ') ?? ''}`),
      hit: { kind: 'wine' as const, id: wine.id, name_ko: wine.name_ko, name_en: wine.name_en, sub: '와인' },
    })),
    ...spirits.map((spirit) => ({
      score: searchScore(query, spirit.name_ko, spirit.name_en,
        `${spirit.country} ${spirit.region} ${spirit.subcategory} ${SPIRIT_CATEGORY_LABEL[spirit.category]}`),
      hit: { kind: 'spirit' as const, id: spirit.id, name_ko: spirit.name_ko, name_en: spirit.name_en, sub: '스피릿' },
    })),
    ...cocktails.map((cocktail) => ({
      score: searchScore(query, cocktail.name_ko, cocktail.name_en, recipeNames.get(cocktail.id)?.join(' ') ?? ''),
      hit: { kind: 'cocktail' as const, id: cocktail.id, name_ko: cocktail.name_ko, name_en: cocktail.name_en, sub: '칵테일' },
    })),
  ]
  return scored
    .filter((item): item is typeof item & { score: number } => item.score !== null)
    .sort((a, b) => a.score - b.score)
    .slice(0, limit)
    .map((item) => item.hit)
}

export function beverageUrl(hit: BeverageHit): string {
  return hit.kind === 'wine' ? `/wine/${hit.id}` : hit.kind === 'spirit' ? `/spirit/${hit.id}` : `/cocktail/${hit.id}`
}
