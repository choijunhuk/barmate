// 주변 바 탭별 목록 구성: Kakao 결과 + 방문 스냅샷을 합쳐 ⭐ 구역과 나머지로 나눈다.
import { distanceKm } from '../../lib/geo'
import { isRevisit } from '../../lib/barVisits'
import type { BarVisit } from '../../lib/barVisits'
import type { BarTaste } from '../../lib/barTaste'
import { toBarPlace } from '../../lib/places'
import type { NearbyBar } from '../../lib/places'
import type { BarKind, BarPlace } from '../../types'

export type BarTab = 'recommend' | BarKind

export interface BarListItem {
  id: string
  place: BarPlace
  phone: string | null
  distanceM: number
  visit: BarVisit | null
}

export interface BarSections {
  revisit: BarListItem[]
  rest: BarListItem[]
}

type Center = { lat: number; lng: number }

function metersFrom(center: Center, place: BarPlace): number {
  return Math.round(distanceKm(center.lat, center.lng, place.lat, place.lng) * 1000)
}

function snapshotItem(visit: BarVisit, center: Center): BarListItem {
  return {
    id: visit.place.kakao_id,
    place: visit.place,
    phone: null,
    distanceM: metersFrom(center, visit.place),
    visit,
  }
}

const byDistance = (a: BarListItem, b: BarListItem) => a.distanceM - b.distanceM

export function buildBarSections(args: {
  tab: BarTab
  results: NearbyBar[]
  visits: BarVisit[]
  center: Center
  radiusM: number
  taste: BarTaste | null
}): BarSections {
  const { tab, results, visits, center, radiusM, taste } = args
  const visitById = new Map(visits.map((v) => [v.place.kakao_id, v]))

  const items: BarListItem[] = results.map((r) => ({
    id: r.kakao_id,
    place: toBarPlace(r),
    phone: r.phone || null,
    distanceM: r.distanceM === null ? metersFrom(center, r) : Math.round(r.distanceM),
    visit: visitById.get(r.kakao_id) ?? null,
  }))
  const inResults = new Set(items.map((i) => i.id))
  for (const visit of visits) {
    if (inResults.has(visit.place.kakao_id)) continue
    const item = snapshotItem(visit, center)
    if (item.distanceM <= radiusM) items.push(item)
  }

  if (tab !== 'recommend') {
    return { revisit: [], rest: items.filter((i) => i.place.kind === tab).sort(byDistance) }
  }

  const isStar = (i: BarListItem) => i.visit !== null && isRevisit(i.visit)
  const tasteRank = (i: BarListItem) => {
    if (!taste) return 0
    const idx = taste.order.indexOf(i.place.kind)
    return idx === -1 ? taste.order.length : idx
  }
  return {
    revisit: items.filter(isStar).sort(byDistance),
    rest: items.filter((i) => !isStar(i)).sort((a, b) => tasteRank(a) - tasteRank(b) || byDistance(a, b)),
  }
}

export function visitedList(visits: BarVisit[], center: Center): BarListItem[] {
  return visits.map((v) => snapshotItem(v, center)).sort(byDistance)
}
