import type {
  Cocktail,
  CocktailIngredient,
  Ingredient,
  IngredientSubstitution,
  SubstitutionQuality,
} from '../types'

// "지금 만들 수 있는 칵테일" 매칭 엔진.
// 대체재는 단일 홉만 따라간다(A→B→C 체인 미허용) — 그래프에 순환이 있어도 무한루프 불가.

export type MakeStatus =
  | 'ready' // 바로 가능 (직접 보유 또는 perfect/good 대체)
  | 'emergency' // 비상 버전 — emergency 대체 필요
  | 'one_more' // 1개만 더 사면 가능
  | 'missing_many' // 2개 이상 부족

export interface SubUse {
  forIngredient: Ingredient // 원래 필요한 재료
  useIngredient: Ingredient // 대신 쓰는 보유 재료
  quality: SubstitutionQuality
  ratio_note: string
  note_ko: string
}

export interface CocktailMatch {
  cocktail: Cocktail
  status: MakeStatus
  substitutionsUsed: SubUse[]
  missing: { ingredient: Ingredient; lowestPrice: number | null }[]
}

const QUALITY_RANK: Record<SubstitutionQuality, number> = {
  perfect: 0,
  good: 1,
  emergency: 2,
}

export interface CanMakeContext {
  cocktails: Cocktail[]
  recipes: CocktailIngredient[]
  ingredients: Ingredient[]
  substitutions: IngredientSubstitution[]
  ownedIngredientIds: Set<string>
  // "1개만 더" 표시용 최저가 조회 (없으면 null)
  priceOf?: (ingredientId: string) => number | null
}

interface Coverage {
  covered: boolean
  sub: SubUse | null // null이면 직접 보유(또는 팬트리)
}

function coverIngredient(
  needed: Ingredient,
  ctx: CanMakeContext,
  ingredientById: Map<string, Ingredient>,
): Coverage | null {
  // 팬트리(설탕/소금 등)는 기본 보유 가정
  if (needed.is_pantry_item || ctx.ownedIngredientIds.has(needed.id)) {
    return { covered: true, sub: null }
  }
  // 단일 홉 대체재: 보유 중인 것 가운데 최고 품질 선택
  const options = ctx.substitutions
    .filter((s) => s.original_id === needed.id && ctx.ownedIngredientIds.has(s.substitute_id))
    .sort((a, b) => QUALITY_RANK[a.quality] - QUALITY_RANK[b.quality])
  const best = options[0]
  if (!best) return null
  const useIngredient = ingredientById.get(best.substitute_id)
  if (!useIngredient) return null
  return {
    covered: true,
    sub: {
      forIngredient: needed,
      useIngredient,
      quality: best.quality,
      ratio_note: best.ratio_note,
      note_ko: best.note_ko,
    },
  }
}

export function matchCocktail(cocktail: Cocktail, ctx: CanMakeContext): CocktailMatch {
  const ingredientById = new Map(ctx.ingredients.map((i) => [i.id, i]))
  const required = ctx.recipes.filter((r) => r.cocktail_id === cocktail.id && !r.is_optional)
  return matchRequired(cocktail, required, ctx, ingredientById)
}

function matchRequired(
  cocktail: Cocktail,
  required: CocktailIngredient[],
  ctx: CanMakeContext,
  ingredientById: Map<string, Ingredient>,
): CocktailMatch {
  const subs: SubUse[] = []
  const missing: CocktailMatch['missing'] = []

  for (const row of required) {
    const needed = ingredientById.get(row.ingredient_id)
    if (!needed) {
      // 마스터에 없는 재료 참조 — 방어적으로 부족 처리
      missing.push({
        ingredient: {
          id: row.ingredient_id,
          name_ko: row.ingredient_id,
          name_en: row.ingredient_id,
          type: 'other',
          spirit_id: null,
          avg_price_krw: null,
          shelf_life_after_open_days: null,
          is_pantry_item: false,
        },
        lowestPrice: null,
      })
      continue
    }
    const coverage = coverIngredient(needed, ctx, ingredientById)
    if (coverage) {
      if (coverage.sub) subs.push(coverage.sub)
    } else {
      missing.push({
        ingredient: needed,
        lowestPrice: ctx.priceOf?.(needed.id) ?? needed.avg_price_krw ?? null,
      })
    }
  }

  let status: MakeStatus
  if (missing.length === 0) {
    status = subs.some((s) => s.quality === 'emergency') ? 'emergency' : 'ready'
  } else if (missing.length === 1) {
    status = 'one_more'
  } else {
    status = 'missing_many'
  }

  return { cocktail, status, substitutionsUsed: subs, missing }
}

const STATUS_RANK: Record<MakeStatus, number> = {
  ready: 0,
  emergency: 1,
  one_more: 2,
  missing_many: 3,
}

// 전체 매칭 — ready → emergency → one_more(싼 것부터) 순 정렬, missing_many 제외
export function matchAll(ctx: CanMakeContext, includeMissingMany = false): CocktailMatch[] {
  const ingredientById = new Map(ctx.ingredients.map((i) => [i.id, i]))
  const requiredByCocktail = new Map<string, CocktailIngredient[]>()
  for (const row of ctx.recipes) {
    if (row.is_optional) continue
    const required = requiredByCocktail.get(row.cocktail_id)
    if (required) required.push(row)
    else requiredByCocktail.set(row.cocktail_id, [row])
  }
  return ctx.cocktails
    .map((c) => matchRequired(c, requiredByCocktail.get(c.id) ?? [], ctx, ingredientById))
    .filter((m) => includeMissingMany || m.status !== 'missing_many')
    .sort(
      (a, b) =>
        STATUS_RANK[a.status] - STATUS_RANK[b.status] ||
        (a.missing[0]?.lowestPrice ?? Infinity) - (b.missing[0]?.lowestPrice ?? Infinity) ||
        a.cocktail.difficulty - b.cocktail.difficulty,
    )
}

// 쇼핑리스트: 선택한 칵테일들의 부족 재료 합산 (보유·팬트리 제외, 중복 재료 1회)
export interface ShoppingItem {
  ingredient: Ingredient
  forCocktails: string[] // name_ko 목록
  lowestPrice: number | null
}

export function buildShoppingList(
  cocktailIds: string[],
  ctx: CanMakeContext,
): { items: ShoppingItem[]; total: number; hasUnknownPrice: boolean } {
  const byIngredient = new Map<string, ShoppingItem>()
  for (const id of cocktailIds) {
    const cocktail = ctx.cocktails.find((c) => c.id === id)
    if (!cocktail) continue
    const match = matchCocktail(cocktail, ctx)
    for (const m of match.missing) {
      const existing = byIngredient.get(m.ingredient.id)
      if (existing) {
        existing.forCocktails.push(cocktail.name_ko)
      } else {
        byIngredient.set(m.ingredient.id, {
          ingredient: m.ingredient,
          forCocktails: [cocktail.name_ko],
          lowestPrice: m.lowestPrice,
        })
      }
    }
  }
  const items = [...byIngredient.values()]
  return {
    items,
    total: items.reduce((sum, i) => sum + (i.lowestPrice ?? 0), 0),
    hasUnknownPrice: items.some((i) => i.lowestPrice === null),
  }
}

// 인분 조절: 레시피 양 배수. filled("잔 채우기")만 잔별 고정 — 나머지(ml/tsp/dash/piece)는 인분 비례
export function scaleAmount(row: CocktailIngredient, servings: number): number {
  if (row.unit === 'filled') return row.amount
  return Math.round(row.amount * servings * 10) / 10
}
