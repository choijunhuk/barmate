import type { CellarEntry, Cocktail, Spirit, Wine } from '../types'

// 도수 트래커 — 절주 톤. 음주 조장 표현 금지, 중립적 정보만 제공.
// 잔 환산 기준: 와인 150ml, 스피릿 30ml, 칵테일은 레시피 도수 기준 150ml.
// 알코올(g) = 용량(ml) × 도수(%) / 100 × 0.789
// 저위험 기준: WHO 계열 가이드라인 다수가 주당 순수 알코올 100g 안팎을 저위험 상한으로 제시.
// ponytail: 기록당 1잔 가정 (양 입력 기능은 v3), 기준치는 상수로 노출해 조정 가능.

export const WEEKLY_LOW_RISK_GRAMS = 100

const ETHANOL_DENSITY = 0.789

export interface WeeklyAlcohol {
  weekStart: string // YYYY-MM-DD (월요일)
  drinks: number // 기록 잔 수
  grams: number // 순수 알코올 g (추정)
  overLowRisk: boolean
}

function gramsFor(
  entry: CellarEntry,
  wines: Map<string, Wine>,
  spirits: Map<string, Spirit>,
  cocktails: Map<string, Cocktail>,
): number {
  const wine = entry.wine_id ? wines.get(entry.wine_id) : undefined
  if (wine) return (150 * wine.abv * ETHANOL_DENSITY) / 100
  const spirit = entry.spirit_id ? spirits.get(entry.spirit_id) : undefined
  if (spirit) return (30 * spirit.abv * ETHANOL_DENSITY) / 100
  const cocktail = entry.cocktail_id ? cocktails.get(entry.cocktail_id) : undefined
  if (cocktail) return (150 * cocktail.abv_estimate * ETHANOL_DENSITY) / 100
  // 직접 입력: 와인 1잔 상당으로 가정 (12%)
  return (150 * 12 * ETHANOL_DENSITY) / 100
}

function mondayOf(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00')
  const day = d.getDay()
  d.setDate(d.getDate() - ((day + 6) % 7))
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function weeklyAlcohol(
  entries: CellarEntry[],
  wines: Wine[],
  spirits: Spirit[],
  cocktails: Cocktail[],
): WeeklyAlcohol[] {
  const wineMap = new Map(wines.map((w) => [w.id, w]))
  const spiritMap = new Map(spirits.map((s) => [s.id, s]))
  const cocktailMap = new Map(cocktails.map((c) => [c.id, c]))

  const byWeek = new Map<string, { drinks: number; grams: number }>()
  for (const e of entries) {
    const week = mondayOf(e.drank_at)
    const cur = byWeek.get(week) ?? { drinks: 0, grams: 0 }
    cur.drinks += 1
    cur.grams += gramsFor(e, wineMap, spiritMap, cocktailMap)
    byWeek.set(week, cur)
  }

  return [...byWeek.entries()]
    .map(([weekStart, { drinks, grams }]) => ({
      weekStart,
      drinks,
      grams: Math.round(grams),
      overLowRisk: grams > WEEKLY_LOW_RISK_GRAMS,
    }))
    .sort((a, b) => a.weekStart.localeCompare(b.weekStart))
}
