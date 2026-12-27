import type { BarInventoryItem, Cocktail, CocktailIngredient, Ingredient } from '../types'

// 홈바 재료 오픈 타이머 + 소모 임박 제안

// 브랜드·잔량을 따질 필요 없이 있다/없다만 체크하는 기본 재료.
// 와인도 칵테일에는 종류만 필요하다 — 어떤 와인인지는 다이어리에 기록한다.
export const BAR_BASICS: { id: string; label: string }[] = [
  { id: 'lemon-juice', label: '레몬즙' },
  { id: 'lime-juice', label: '라임즙' },
  { id: 'lemon-lime-soda', label: '사이다' },
  { id: 'cola', label: '콜라' },
  { id: 'soda-water', label: '탄산수' },
  { id: 'tonic-water', label: '토닉워터' },
  { id: 'ginger-ale', label: '진저에일' },
  { id: 'orange-juice', label: '오렌지주스' },
  { id: 'cranberry-juice', label: '크랜베리주스' },
  { id: 'pineapple-juice', label: '파인애플주스' },
  { id: 'grapefruit-juice', label: '자몽주스' },
  { id: 'milk', label: '우유' },
  { id: 'heavy-cream', label: '생크림' },
  { id: 'egg-white', label: '계란 흰자' },
  { id: 'simple-syrup', label: '심플시럽' },
  { id: 'mint-leaves', label: '민트' },
  { id: 'ba-beer', label: '맥주' },
  { id: 'ba-red-wine', label: '레드 와인' },
  { id: 'ba-white-wine', label: '화이트 와인' },
  { id: 'sparkling-wine', label: '스파클링 와인' },
]
export const BAR_BASIC_IDS = new Set(BAR_BASICS.map((b) => b.id))

// 레시피에는 안 쓰이지만 내 바에 이름으로 남겨 둘 수 있는 종류 — 선택 목록 맨 위에 따로 묶는다
export const CATCH_ALL_IDS = new Set(['soju-distilled', 'baijiu', 'liqueur-other', 'spirit-other'])

export const PASTE_LIMIT = 100

// 메모장에서 붙여넣은 술 목록 → 이름들. 줄·쉼표로 나누고 글머리표·번호와 중복을 뺀다.
export function parseBottleList(text: string): string[] {
  const seen = new Set<string>()
  for (const line of text.split(/[\n,]+/)) {
    const name = line.replace(/^\s*(?:[-*•·✓]\s*|\d+[.)]\s+)/, '').trim().slice(0, 80)
    if (name) seen.add(name)
  }
  return [...seen].slice(0, PASTE_LIMIT)
}

const sameBottle = (a: { ingredient_id: string; label?: string }, id: string, label: string) =>
  a.ingredient_id === id && (a.label ?? '') === label

// 선반 스캔에서 고른 병 중 새로 등록할 것만. 같은 병을 두 번 읽거나(브랜드명 + 재료명)
// 이미 가진 병은 빼고, 같은 재료의 브랜드 병이 있으면 이름 없는 쪽은 버린다.
export function newBottles(
  picks: readonly { id: string; label: string }[],
  inventory: readonly BarInventoryItem[],
): { id: string; label: string }[] {
  const named = (p: { id: string; label: string }) => !!p.label && !BAR_BASIC_IDS.has(p.id)
  const out: { id: string; label: string }[] = []
  for (const p of picks) {
    if (!p.id) continue
    const label = named(p) ? p.label : ''
    if (inventory.some((i) => sameBottle(i, p.id, label)) || out.some((o) => o.id === p.id && o.label === label)) continue
    if (!label && (inventory.some((i) => i.ingredient_id === p.id) || picks.some((q) => q.id === p.id && named(q)))) continue
    out.push({ id: p.id, label })
  }
  return out
}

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
