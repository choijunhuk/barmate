import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { KakaoPlaceDoc, KakaoSearchOptions, KakaoStatus } from './kakao'
import { distanceKm } from './geo'

vi.mock('./kakao', () => ({ loadKakao: vi.fn() }))

import { loadKakao } from './kakao'
import {
  BAR_KEYWORDS,
  PlacesError,
  isBarCategory,
  kindFromCategory,
  kindFromQuery,
  mergeKeywordResults,
  searchBarsByKeyword,
  searchNearbyBars,
  toBarPlace,
  toNearbyBar,
} from './places'

const WINE = '음식점 > 술집 > 와인바'
const COCKTAIL = '음식점 > 술집 > 칵테일바'
const WHISKY = '음식점 > 술집 > 위스키바'
const BAR = '음식점 > 술집 > 바'
const CAFE = '음식점 > 카페 > 커피전문점'
// 2026-12-06 실제 Kakao 응답(강남역 반경 2km)에서 본 분류
const COCKTAIL_DEEP = '음식점 > 술집 > 칵테일바 > 야화 혼술바'
const PUB = '음식점 > 술집'
const HOF = '음식점 > 술집 > 호프,요리주점'

const center = { lat: 37.5665, lng: 126.978 }

function doc(over: Partial<KakaoPlaceDoc> = {}): KakaoPlaceDoc {
  return {
    id: '1',
    place_name: '바 하나',
    category_name: BAR,
    phone: '02-000-0000',
    address_name: '서울 중구 지번 1',
    road_address_name: '서울 중구 도로 1',
    x: '126.98',
    y: '37.57',
    place_url: 'http://place.map.kakao.com/1',
    distance: '',
    ...over,
  }
}

describe('isBarCategory', () => {
  it('accepts 술집 categories only', () => {
    expect(isBarCategory(WINE)).toBe(true)
    expect(isBarCategory(CAFE)).toBe(false)
    expect(isBarCategory('음식점 > 한식')).toBe(false)
  })
})

describe('kindFromCategory', () => {
  it('reads the last level', () => {
    expect(kindFromCategory(WINE)).toBe('wine')
    expect(kindFromCategory(COCKTAIL)).toBe('cocktail')
    expect(kindFromCategory(WHISKY)).toBe('whisky')
  })
  it('returns null when undecidable', () => {
    expect(kindFromCategory(BAR)).toBeNull()
    expect(kindFromCategory('음식점 > 와인 > 술집')).toBeNull()
  })
  it('reads deeper levels under 술집', () => {
    expect(kindFromCategory(COCKTAIL_DEEP)).toBe('cocktail')
  })
})

describe('kindFromQuery', () => {
  it('detects the kind or defaults to cocktail', () => {
    expect(kindFromQuery('을지로 와인')).toBe('wine')
    expect(kindFromQuery('위스키 성수')).toBe('whisky')
    expect(kindFromQuery('바 텐더')).toBe('cocktail')
  })
})

describe('toNearbyBar', () => {
  it('maps fields and prefers the road address', () => {
    const bar = toNearbyBar(doc({ distance: '120' }), 'wine', null)
    expect(bar).toMatchObject({
      kakao_id: '1',
      name: '바 하나',
      address: '서울 중구 도로 1',
      lat: 37.57,
      lng: 126.98,
      kind: 'wine',
      phone: '02-000-0000',
      distanceM: 120,
    })
  })
  it('gives null distance without distance and center', () => {
    expect(toNearbyBar(doc(), 'wine', null).distanceM).toBeNull()
  })
})

describe('mergeKeywordResults', () => {
  it('drops non-bar places', () => {
    const out = mergeKeywordResults([{ kind: 'wine', docs: [doc({ category_name: CAFE })] }], center)
    expect(out).toEqual([])
  })
  it('drops places with non-finite coordinates', () => {
    const out = mergeKeywordResults([{ kind: 'wine', docs: [doc({ x: '', y: 'abc' })] }], center)
    expect(out).toEqual([])
  })
  it('merges the same id and keeps the first keyword kind', () => {
    const out = mergeKeywordResults(
      [
        { kind: 'cocktail', docs: [doc()] },
        { kind: 'wine', docs: [doc()] },
      ],
      center,
    )
    expect(out).toHaveLength(1)
    expect(out[0].kind).toBe('wine')
  })
  it('category wins over keyword', () => {
    const out = mergeKeywordResults([{ kind: 'wine', docs: [doc({ category_name: COCKTAIL })] }], center)
    expect(out[0].kind).toBe('cocktail')
  })
  it('classifies a deeper cocktail category as cocktail even from the whisky keyword', () => {
    const out = mergeKeywordResults([{ kind: 'whisky', docs: [doc({ category_name: COCKTAIL_DEEP })] }], center)
    expect(out[0].kind).toBe('cocktail')
  })
  it('drops other 술집 types such as 호프 (위스키바 검색에 섞여 옴)', () => {
    const out = mergeKeywordResults([{ kind: 'whisky', docs: [doc({ category_name: HOF })] }], center)
    expect(out).toEqual([])
  })
  it('keeps a plain 술집 and a generic 바 with the keyword kind', () => {
    const out = mergeKeywordResults(
      [{ kind: 'whisky', docs: [doc({ id: 'plain', category_name: PUB }), doc({ id: 'bar', category_name: BAR })] }],
      center,
    )
    expect(out.map((b) => b.kakao_id).sort()).toEqual(['bar', 'plain'])
    expect(out.every((b) => b.kind === 'whisky')).toBe(true)
  })
  it('uses distance when present, otherwise computes it', () => {
    const a = mergeKeywordResults([{ kind: 'wine', docs: [doc({ distance: '350' })] }], center)
    expect(a[0].distanceM).toBe(350)
    const b = mergeKeywordResults([{ kind: 'wine', docs: [doc({ distance: '' })] }], center)
    expect(b[0].distanceM).toBe(Math.round(distanceKm(center.lat, center.lng, 37.57, 126.98) * 1000))
  })
  it('sorts by distance ascending', () => {
    const out = mergeKeywordResults(
      [
        {
          kind: 'wine',
          docs: [doc({ id: 'far', distance: '900' }), doc({ id: 'near', distance: '100' })],
        },
      ],
      center,
    )
    expect(out.map((b) => b.kakao_id)).toEqual(['near', 'far'])
  })
  it('falls back to the lot-number address', () => {
    const out = mergeKeywordResults([{ kind: 'wine', docs: [doc({ road_address_name: '' })] }], center)
    expect(out[0].address).toBe('서울 중구 지번 1')
  })
})

describe('toBarPlace', () => {
  it('keeps only the BarPlace keys', () => {
    const bar = toNearbyBar(doc({ distance: '10' }), 'wine', null)
    expect(Object.keys(toBarPlace(bar)).sort()).toEqual([
      'address',
      'kakao_id',
      'kind',
      'lat',
      'lng',
      'name',
      'place_url',
    ])
  })
})

type Fixture = { docs: KakaoPlaceDoc[]; status: KakaoStatus }

function fakeMaps(byKeyword: Record<string, Fixture>) {
  const calls: { keyword: string; opts: KakaoSearchOptions | undefined }[] = []
  class Places {
    keywordSearch(
      keyword: string,
      cb: (docs: KakaoPlaceDoc[], status: KakaoStatus) => void,
      opts?: KakaoSearchOptions,
    ) {
      calls.push({ keyword, opts })
      const f = byKeyword[keyword] ?? { docs: [], status: 'ZERO_RESULT' as const }
      cb(f.docs, f.status)
    }
  }
  class LatLng {
    lat: number
    lng: number
    constructor(lat: number, lng: number) {
      this.lat = lat
      this.lng = lng
    }
  }
  const maps = {
    LatLng,
    services: {
      Places,
      Status: { OK: 'OK', ZERO_RESULT: 'ZERO_RESULT', ERROR: 'ERROR' },
      SortBy: { ACCURACY: 'accuracy', DISTANCE: 'distance' },
    },
  }
  return { maps, calls }
}

const mockLoad = vi.mocked(loadKakao)

beforeEach(() => {
  mockLoad.mockReset()
})

describe('searchNearbyBars', () => {
  it('searches the three keywords within the radius', async () => {
    const { maps, calls } = fakeMaps({
      와인바: { docs: [doc({ id: 'w', category_name: WINE, distance: '300' })], status: 'OK' },
    })
    mockLoad.mockResolvedValue(maps as never)
    const out = await searchNearbyBars(center, 2000)
    expect(new Set(calls.map((c) => c.keyword))).toEqual(
      new Set([BAR_KEYWORDS.wine, BAR_KEYWORDS.cocktail, BAR_KEYWORDS.whisky]),
    )
    expect(calls.map((c) => c.keyword).sort()).toEqual(['와인바', '위스키바', '칵테일바'].sort())
    for (const c of calls) {
      expect(c.opts?.radius).toBe(2000)
      expect(c.opts?.sort).toBe('distance')
      expect(c.opts?.location).toEqual({ lat: center.lat, lng: center.lng })
    }
    expect(out.map((b) => b.kakao_id)).toEqual(['w'])
  })
  it('treats ZERO_RESULT as empty', async () => {
    const { maps } = fakeMaps({
      와인바: { docs: [], status: 'ZERO_RESULT' },
      칵테일바: { docs: [doc({ id: 'c', category_name: COCKTAIL, distance: '50' })], status: 'OK' },
    })
    mockLoad.mockResolvedValue(maps as never)
    const out = await searchNearbyBars(center, 2000)
    expect(out.map((b) => b.kakao_id)).toEqual(['c'])
  })
  it('rejects with PlacesError on ERROR', async () => {
    const { maps } = fakeMaps({ 와인바: { docs: [], status: 'ERROR' } })
    mockLoad.mockResolvedValue(maps as never)
    await expect(searchNearbyBars(center, 2000)).rejects.toBeInstanceOf(PlacesError)
  })
  it('rejects with PlacesError when the SDK fails to load', async () => {
    mockLoad.mockRejectedValue(new Error('no key'))
    const err = await searchNearbyBars(center, 2000).catch((e) => e)
    expect(err).toBeInstanceOf(PlacesError)
    expect(err.name).toBe('PlacesError')
  })
})

describe('searchBarsByKeyword', () => {
  it('returns [] without loading the SDK for blank queries', async () => {
    expect(await searchBarsByKeyword('', center)).toEqual([])
    expect(await searchBarsByKeyword('  ', center)).toEqual([])
    expect(mockLoad).not.toHaveBeenCalled()
  })
  it('omits location when center is null', async () => {
    const { maps, calls } = fakeMaps({ 을지로: { docs: [], status: 'ZERO_RESULT' } })
    mockLoad.mockResolvedValue(maps as never)
    await searchBarsByKeyword('을지로', null)
    expect(calls[0].opts).toEqual({})
  })
  it('passes location and distance sort when center is given', async () => {
    const { maps, calls } = fakeMaps({})
    mockLoad.mockResolvedValue(maps as never)
    await searchBarsByKeyword('을지로', center)
    expect(calls[0].opts).toEqual({ location: { lat: center.lat, lng: center.lng }, sort: 'distance' })
  })
  it('drops cafes and keeps Kakao order', async () => {
    const { maps } = fakeMaps({
      을지로: {
        docs: [
          doc({ id: 'b', distance: '900' }),
          doc({ id: 'cafe', category_name: CAFE }),
          doc({ id: 'a', distance: '100' }),
        ],
        status: 'OK',
      },
    })
    mockLoad.mockResolvedValue(maps as never)
    const out = await searchBarsByKeyword('을지로', center)
    expect(out.map((b) => b.kakao_id)).toEqual(['b', 'a'])
  })
  it('keeps other 술집 types for a typed search (마신 곳을 직접 찾는 경우)', async () => {
    const { maps } = fakeMaps({ '을지로 호프': { docs: [doc({ category_name: HOF })], status: 'OK' } })
    mockLoad.mockResolvedValue(maps as never)
    const out = await searchBarsByKeyword('을지로 호프', null)
    expect(out).toHaveLength(1)
  })
  it('uses the query kind for undecidable categories', async () => {
    const { maps } = fakeMaps({ '을지로 와인': { docs: [doc({ category_name: BAR })], status: 'OK' } })
    mockLoad.mockResolvedValue(maps as never)
    const out = await searchBarsByKeyword('을지로 와인', null)
    expect(out[0].kind).toBe('wine')
  })
  it('rejects with PlacesError on ERROR', async () => {
    const { maps } = fakeMaps({ x: { docs: [], status: 'ERROR' } })
    mockLoad.mockResolvedValue(maps as never)
    await expect(searchBarsByKeyword('x', null)).rejects.toBeInstanceOf(PlacesError)
  })
  it('rejects with PlacesError when the SDK fails to load', async () => {
    mockLoad.mockRejectedValue(new Error('no key'))
    await expect(searchBarsByKeyword('x', null)).rejects.toBeInstanceOf(PlacesError)
  })
})

describe('stored-place validation', () => {
  const bad: [string, Partial<KakaoPlaceDoc>][] = [
    ['blank x', { x: '' }],
    ['whitespace y', { y: '  ' }],
    ['non-numeric y', { y: 'abc' }],
    ['non-kakao place_url', { place_url: 'https://example.com/1' }],
  ]

  it.each(bad)('searchNearbyBars drops a document with %s', async (_label, over) => {
    const { maps } = fakeMaps({
      와인바: {
        docs: [doc({ id: 'bad', category_name: WINE, ...over }), doc({ id: 'ok', category_name: WINE })],
        status: 'OK',
      },
    })
    mockLoad.mockResolvedValue(maps as never)
    const out = await searchNearbyBars(center, 2000)
    expect(out.map((b) => b.kakao_id)).toEqual(['ok'])
  })

  it.each(bad)('searchBarsByKeyword drops a document with %s', async (_label, over) => {
    const { maps } = fakeMaps({
      을지로: { docs: [doc({ id: 'bad', ...over }), doc({ id: 'ok' })], status: 'OK' },
    })
    mockLoad.mockResolvedValue(maps as never)
    const out = await searchBarsByKeyword('을지로', center)
    expect(out.map((b) => b.kakao_id)).toEqual(['ok'])
  })
})
