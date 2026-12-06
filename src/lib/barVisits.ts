// 기록에 남은 바 스냅샷을 바별 방문으로 집계한다.
import { isBarPlace } from './barPlace'
import type { BarPlace, CellarEntry } from '../types'

export interface VisitDrink {
  name: string
  rating: number
}

export interface BarVisit {
  place: BarPlace
  avgRating: number
  count: number
  drinks: VisitDrink[]
}

export const REVISIT_MIN_AVG = 4
const MAX_DRINKS = 3

export function groupVisits(
  entries: CellarEntry[],
  nameOf: (entry: CellarEntry) => string | null,
): BarVisit[] {
  const byBar = new Map<string, CellarEntry[]>()
  for (const entry of entries) {
    if (!isBarPlace(entry.place)) continue
    const id = entry.place.kakao_id
    const group = byBar.get(id)
    if (group) group.push(entry)
    else byBar.set(id, [entry])
  }

  const grouped = [...byBar.values()].map((group) => {
    const latestFirst = [...group].sort((a, b) => b.drank_at.localeCompare(a.drank_at))
    const drinks: VisitDrink[] = []
    for (const e of latestFirst) {
      if (drinks.length >= MAX_DRINKS) break
      const name = nameOf(e)
      if (name !== null) drinks.push({ name, rating: e.rating })
    }
    const visit: BarVisit = {
      place: latestFirst[0].place as BarPlace,
      avgRating: group.reduce((sum, e) => sum + e.rating, 0) / group.length,
      count: group.length,
      drinks,
    }
    return { visit, lastAt: latestFirst[0].drank_at }
  })

  return grouped.sort((a, b) => b.lastAt.localeCompare(a.lastAt)).map((g) => g.visit)
}

export function isRevisit(visit: BarVisit): boolean {
  return visit.count >= 1 && visit.avgRating >= REVISIT_MIN_AVG
}
