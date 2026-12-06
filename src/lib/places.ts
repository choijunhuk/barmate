// Kakao 장소 검색: 술집만 골라 BarPlace로 변환한다. 좌표는 요청 옵션에만 쓰고 기록하지 않는다.
import { BAR_KINDS, isBarPlace } from './barPlace'
import { distanceKm } from './geo'
import { loadKakao } from './kakao'
import type { KakaoMaps, KakaoPlaceDoc, KakaoSearchOptions } from './kakao'
import type { BarKind, BarPlace } from '../types'

export interface NearbyBar extends BarPlace {
  phone: string
  distanceM: number | null
}

type Center = { lat: number; lng: number }

export class PlacesError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'PlacesError'
  }
}

export const BAR_KEYWORDS: Record<BarKind, string> = {
  wine: '와인바',
  cocktail: '칵테일바',
  whisky: '위스키바',
}

export function isBarCategory(categoryName: string): boolean {
  return categoryName.includes('술집')
}

// '술집' 아래 세부 업종들. '음식점 > 술집 > 칵테일바 > 야화 혼술바' → ['칵테일바', '야화 혼술바']. '술집' 단계가 없으면 null.
function levelsUnderPub(categoryName: string): string[] | null {
  const levels = categoryName.split(' > ')
  const i = levels.indexOf('술집')
  return i === -1 ? null : levels.slice(i + 1)
}

function kindFromLabel(label: string): BarKind | null {
  if (label.includes('와인')) return 'wine'
  if (label.includes('칵테일')) return 'cocktail'
  if (label.includes('위스키')) return 'whisky'
  return null
}

// 실제 Kakao 분류는 '칵테일바 > 야화 혼술바'처럼 한 단계 더 깊을 수 있어, 술집 아래 단계를 위에서부터 본다.
export function kindFromCategory(categoryName: string): BarKind | null {
  const levels = levelsUnderPub(categoryName) ?? [categoryName.split(' > ').pop() ?? '']
  for (const level of levels) {
    const kind = kindFromLabel(level)
    if (kind) return kind
  }
  return null
}

// 주변 바 추천용. Kakao는 '위스키바' 검색에 호프·요리주점도 섞어 돌려주므로, 와인·칵테일·위스키가 아닌
// 다른 술집 업종은 뺀다. 세부 업종이 없거나('술집') 그냥 '바'면 업종을 몰라 남기고 검색어 종류로 분류한다.
function isNearbyBarCategory(categoryName: string): boolean {
  if (!isBarCategory(categoryName)) return false
  const sub = levelsUnderPub(categoryName)?.[0]
  return sub === undefined || sub === '바' || kindFromLabel(sub) !== null
}

export function kindFromQuery(query: string): BarKind {
  return kindFromLabel(query) ?? 'cocktail'
}

export function toNearbyBar(doc: KakaoPlaceDoc, fallbackKind: BarKind, center: Center | null): NearbyBar {
  const lat = Number(doc.y)
  const lng = Number(doc.x)
  const given = doc.distance.trim() === '' ? NaN : Number(doc.distance)
  let distanceM: number | null
  if (Number.isFinite(given)) distanceM = given
  else if (center) distanceM = Math.round(distanceKm(center.lat, center.lng, lat, lng) * 1000)
  else distanceM = null
  return {
    kakao_id: doc.id,
    name: doc.place_name,
    address: doc.road_address_name !== '' ? doc.road_address_name : doc.address_name,
    lat,
    lng,
    kind: kindFromCategory(doc.category_name) ?? fallbackKind,
    place_url: doc.place_url,
    phone: doc.phone,
    distanceM,
  }
}

// 저장 가능한 형태(isBarPlace)가 아니면 버린다. Number('')는 0이라 빈 좌표를 따로 거른다.
// acceptCategory: 주변 바 추천은 좁게(isNearbyBarCategory), 사용자가 직접 친 검색은 술집 전부(isBarCategory).
function toValidBar(
  doc: KakaoPlaceDoc,
  fallbackKind: BarKind,
  center: Center | null,
  acceptCategory: (categoryName: string) => boolean,
): NearbyBar | null {
  if (!acceptCategory(doc.category_name)) return null
  if (doc.x.trim() === '' || doc.y.trim() === '') return null
  const bar = toNearbyBar(doc, fallbackKind, center)
  return isBarPlace(toBarPlace(bar)) ? bar : null
}

export function mergeKeywordResults(
  groups: { kind: BarKind; docs: KakaoPlaceDoc[] }[],
  center: Center,
): NearbyBar[] {
  const ordered = [...groups].sort((a, b) => BAR_KINDS.indexOf(a.kind) - BAR_KINDS.indexOf(b.kind))
  const seen = new Set<string>()
  const merged: NearbyBar[] = []
  for (const group of ordered) {
    for (const doc of group.docs) {
      if (seen.has(doc.id)) continue
      const bar = toValidBar(doc, group.kind, center, isNearbyBarCategory)
      if (!bar) continue
      seen.add(doc.id)
      merged.push(bar)
    }
  }
  return merged.sort((a, b) => (a.distanceM ?? Infinity) - (b.distanceM ?? Infinity))
}

export function toBarPlace(bar: NearbyBar): BarPlace {
  return {
    kakao_id: bar.kakao_id,
    name: bar.name,
    address: bar.address,
    lat: bar.lat,
    lng: bar.lng,
    kind: bar.kind,
    place_url: bar.place_url,
  }
}

async function loadMaps(): Promise<KakaoMaps> {
  try {
    return await loadKakao()
  } catch {
    throw new PlacesError('지도를 불러오지 못했어요')
  }
}

function keywordSearch(
  maps: KakaoMaps,
  keyword: string,
  opts: KakaoSearchOptions,
): Promise<KakaoPlaceDoc[]> {
  return new Promise((resolve, reject) => {
    new maps.services.Places().keywordSearch(
      keyword,
      (docs, status) => {
        if (status === maps.services.Status.OK) resolve(docs)
        else if (status === maps.services.Status.ZERO_RESULT) resolve([])
        else reject(new PlacesError('장소 검색에 실패했어요'))
      },
      opts,
    )
  })
}

export async function searchNearbyBars(center: Center, radiusM: number): Promise<NearbyBar[]> {
  const maps = await loadMaps()
  const opts: KakaoSearchOptions = {
    location: new maps.LatLng(center.lat, center.lng),
    radius: radiusM,
    sort: maps.services.SortBy.DISTANCE,
  }
  const groups = await Promise.all(
    BAR_KINDS.map(async (kind) => ({ kind, docs: await keywordSearch(maps, BAR_KEYWORDS[kind], opts) })),
  )
  return mergeKeywordResults(groups, center)
}

export async function searchBarsByKeyword(query: string, center: Center | null): Promise<NearbyBar[]> {
  const keyword = query.trim()
  if (keyword === '') return []
  const maps = await loadMaps()
  const opts: KakaoSearchOptions = center
    ? { location: new maps.LatLng(center.lat, center.lng), sort: maps.services.SortBy.DISTANCE }
    : {}
  const docs = await keywordSearch(maps, keyword, opts)
  const kind = kindFromQuery(keyword)
  return docs.flatMap((d) => toValidBar(d, kind, center, isBarCategory) ?? [])
}
