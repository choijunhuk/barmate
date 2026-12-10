import type { Cocktail, CocktailIngredient, Ingredient, Pairing, Wine } from '../types'
import { findPairingsForFood } from './pairing'
import { scaleAmount } from './canMake'

// 홈파티 코스: 식전 스파클링 1 → 메인 페어링 1~2 → (여유 시) 디저트 와인
// 병당 5잔 기준 잔 수 계산.
export const GLASSES_PER_BOTTLE = 5

export interface PartyInput {
  people: number
  menus: string[]
  budget: number
}

export interface PartySlot {
  role: '식전 스파클링' | '메인' | '디저트'
  wine: PricedWine
  reason: string
}

export interface PartyPlan {
  ok: true
  slots: PartySlot[]
  totalPrice: number
  totalBottles: number
  glassesPerPerson: number
}

export interface PartyFail {
  ok: false
  message: string
  minBudget: number // 이 예산이면 최소 구성 가능
}

type PricedWine = Wine & { avg_price_krw: number }

const hasPrice = (wine: Wine): wine is PricedWine => wine.avg_price_krw != null

function cheapest(wines: PricedWine[]): PricedWine | undefined {
  return [...wines].sort((a, b) => a.avg_price_krw - b.avg_price_krw)[0]
}

function bestUnder(wines: PricedWine[], max: number): PricedWine | undefined {
  // 예산 내 가장 비싼 것 = 슬롯 예산을 최대한 활용 (입문자 친화 우선)
  const pool = wines.filter((w) => w.avg_price_krw <= max)
  return [...pool].sort(
    (a, b) =>
      Number(b.beginner_friendly) - Number(a.beginner_friendly) ||
      b.avg_price_krw - a.avg_price_krw,
  )[0]
}

export function planParty(
  wines: Wine[],
  pairings: Pairing[],
  input: PartyInput,
): PartyPlan | PartyFail {
  const { people, menus, budget } = input
  const sparklings = wines.filter((w): w is PricedWine => w.type === 'sparkling' && hasPrice(w))
  const desserts = wines.filter((w): w is PricedWine => w.type === 'dessert' && hasPrice(w))

  // 메뉴별 페어링 후보 (specific 우선, 없으면 category 타입 전체)
  const mainCandidates: { wine: PricedWine; reason: string }[] = []
  const seen = new Set<string>()
  for (const menu of menus) {
    const r = findPairingsForFood(pairings, wines, menu)
    for (const s of r.specific) {
      if (!seen.has(s.wine.id) && hasPrice(s.wine)) {
        seen.add(s.wine.id)
        mainCandidates.push({ wine: s.wine, reason: `${menu}: ${s.pairing.reason_ko}` })
      }
    }
    for (const c of r.category) {
      for (const w of wines.filter((w): w is PricedWine => w.type === c.wine_type && hasPrice(w))) {
        if (!seen.has(w.id)) {
          seen.add(w.id)
          mainCandidates.push({ wine: w, reason: `${menu}: ${c.reason_ko}` })
        }
      }
    }
  }
  if (mainCandidates.length === 0) {
    // 메뉴 매칭 실패 → 무난한 레드/화이트 전체를 후보로
    for (const w of wines.filter((w): w is PricedWine => (w.type === 'red' || w.type === 'white') && hasPrice(w))) {
      mainCandidates.push({ wine: w, reason: '두루 무난한 선택' })
    }
  }

  const mainCount = people >= 4 || menus.length >= 2 ? 2 : 1

  // 최소 구성 비용 (전부 최저가로)
  const minSparkling = cheapest(sparklings)
  const sortedMains = [...mainCandidates].sort(
    (a, b) => a.wine.avg_price_krw - b.wine.avg_price_krw,
  )
  const minMains = sortedMains.slice(0, mainCount)
  if (!minSparkling || minMains.length < mainCount) {
    return { ok: false, message: '와인 데이터가 부족해요', minBudget: 0 }
  }
  const minTotal =
    minSparkling.avg_price_krw + minMains.reduce((s, m) => s + m.wine.avg_price_krw, 0)

  if (minTotal > budget) {
    return {
      ok: false,
      message: `이 인원·메뉴 구성은 최소 ${minTotal.toLocaleString('ko-KR')}원이 필요해요. 예산을 조금 올려보세요!`,
      minBudget: minTotal,
    }
  }

  // 예산 배분: 스파클링 25% / 메인 60% / 디저트 15%
  const slots: PartySlot[] = []
  const sparkling = bestUnder(sparklings, budget * 0.25) ?? minSparkling
  slots.push({ role: '식전 스파클링', wine: sparkling, reason: '시작은 가볍게 축배부터' })

  let spent = sparkling.avg_price_krw
  const mainBudgetEach = (budget * 0.6) / mainCount
  const pickedMains: PartySlot[] = []
  for (let i = 0; i < mainCount; i++) {
    const remaining = budget - spent - (mainCount - 1 - i) * (minMains[0]?.wine.avg_price_krw ?? 0)
    const pool = mainCandidates.filter(
      (c) => !pickedMains.some((p) => p.wine.id === c.wine.id) && c.wine.id !== sparkling.id,
    )
    const pick =
      pool
        .filter((c) => c.wine.avg_price_krw <= Math.min(mainBudgetEach, remaining))
        .sort((a, b) => b.wine.avg_price_krw - a.wine.avg_price_krw)[0] ??
      [...pool].sort((a, b) => a.wine.avg_price_krw - b.wine.avg_price_krw)[0]
    if (pick) {
      pickedMains.push({ role: '메인', wine: pick.wine, reason: pick.reason })
      spent += pick.wine.avg_price_krw
    }
  }
  slots.push(...pickedMains)

  // 디저트: 남은 예산 안에서 옵션
  const dessert = bestUnder(desserts, budget - spent)
  if (dessert) {
    slots.push({ role: '디저트', wine: dessert, reason: '달콤한 마무리 (옵션)' })
    spent += dessert.avg_price_krw
  }

  if (spent > budget) {
    // 디저트 없이도 초과라면 위 minTotal 체크에서 걸렸어야 함 — 방어적으로 디저트 제거
    const withoutDessert = slots.filter((s) => s.role !== '디저트')
    spent = withoutDessert.reduce((s, x) => s + x.wine.avg_price_krw, 0)
    slots.length = 0
    slots.push(...withoutDessert)
  }

  const totalBottles = slots.length
  return {
    ok: true,
    slots,
    totalPrice: spent,
    totalBottles,
    glassesPerPerson: Math.round(((totalBottles * GLASSES_PER_BOTTLE) / people) * 10) / 10,
  }
}

// BarMate: 웰컴 칵테일 — 만들기 쉬운 클래식 1종 + 인원수만큼 재료량 계산
export interface WelcomeCocktailPlan {
  cocktail: Cocktail
  ingredients: { ingredient: Ingredient; amount: number; unit: CocktailIngredient['unit'] }[]
}

const WELCOME_CANDIDATES = ['aperol-spritz', 'gin-tonic', 'whisky-highball', 'mojito']

export function planWelcomeCocktail(
  cocktails: Cocktail[],
  recipes: CocktailIngredient[],
  ingredients: Ingredient[],
  people: number,
): WelcomeCocktailPlan | null {
  const ingredientById = new Map(ingredients.map((i) => [i.id, i]))
  const pick =
    WELCOME_CANDIDATES.map((id) => cocktails.find((c) => c.id === id)).find(Boolean) ??
    cocktails.find((c) => c.difficulty === 1 && c.technique === 'build')
  if (!pick) return null

  const rows = recipes
    .filter((r) => r.cocktail_id === pick.id && !r.is_optional)
    .sort((a, b) => a.sort_order - b.sort_order)
  return {
    cocktail: pick,
    ingredients: rows.map((r) => ({
      ingredient:
        ingredientById.get(r.ingredient_id) ??
        ({ id: r.ingredient_id, name_ko: r.ingredient_id } as Ingredient),
      amount: scaleAmount(r, people),
      unit: r.unit,
    })),
  }
}
