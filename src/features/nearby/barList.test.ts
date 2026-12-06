import { describe, expect, it } from 'vitest'
import { buildBarSections, visitedList } from './barList'
import type { BarVisit } from '../../lib/barVisits'
import type { NearbyBar } from '../../lib/places'
import type { BarPlace } from '../../types'

const center = { lat: 37.5, lng: 127.0 }
const radiusM = 2000
// 위도 1도 ≈ 111.2km → 0.001도 ≈ 111m
const lat = (m: number) => 37.5 + m / 111195

const bar = (id: string, kind: BarPlace['kind'], distanceM: number | null, over: Partial<NearbyBar> = {}): NearbyBar => ({
  kakao_id: id,
  name: `바 ${id}`,
  address: '서울',
  lat: lat(distanceM ?? 0),
  lng: 127.0,
  kind,
  place_url: `https://place.map.kakao.com/${id}`,
  phone: '02-123',
  distanceM,
  ...over,
})

const visit = (b: Pick<BarPlace, 'kakao_id' | 'kind' | 'lat'>, avgRating: number): BarVisit => ({
  place: {
    kakao_id: b.kakao_id,
    name: `바 ${b.kakao_id}`,
    address: '서울',
    lat: b.lat,
    lng: 127.0,
    kind: b.kind,
    place_url: `https://place.map.kakao.com/${b.kakao_id}`,
  },
  avgRating,
  count: 1,
  drinks: [],
})

const ids = (items: { id: string }[]) => items.map((i) => i.id)

describe('buildBarSections', () => {
  it('recommend: a revisit bar from results appears only in the revisit section', () => {
    const results = [bar('a', 'wine', 300), bar('b', 'wine', 100)]
    const v = visit(results[0], 5)
    const { revisit, rest } = buildBarSections({ tab: 'recommend', results, visits: [v], center, radiusM, taste: null })
    expect(ids(revisit)).toEqual(['a'])
    expect(ids(rest)).toEqual(['b'])
    expect(revisit[0].visit).toBe(v)
    expect(revisit[0].phone).toBe('02-123')
  })

  it('recommend: a revisit bar missing from results but inside the radius is shown from its snapshot', () => {
    const v = visit({ kakao_id: 's', kind: 'whisky', lat: lat(500) }, 4.5)
    const { revisit } = buildBarSections({ tab: 'recommend', results: [], visits: [v], center, radiusM, taste: null })
    expect(ids(revisit)).toEqual(['s'])
    expect(revisit[0].phone).toBeNull()
    expect(revisit[0].distanceM).toBeGreaterThan(495)
    expect(revisit[0].distanceM).toBeLessThan(505)
    expect(Number.isInteger(revisit[0].distanceM)).toBe(true)
  })

  it('recommend: a visited bar outside the radius is omitted', () => {
    const v = visit({ kakao_id: 'far', kind: 'wine', lat: lat(10000) }, 5)
    const { revisit, rest } = buildBarSections({ tab: 'recommend', results: [], visits: [v], center, radiusM, taste: null })
    expect(revisit).toEqual([])
    expect(rest).toEqual([])
  })

  it('recommend: revisit is sorted by distance', () => {
    const results = [bar('a', 'wine', 900), bar('b', 'wine', 100)]
    const visits = results.map((r) => visit(r, 5))
    const { revisit } = buildBarSections({ tab: 'recommend', results, visits, center, radiusM, taste: null })
    expect(ids(revisit)).toEqual(['b', 'a'])
  })

  it('recommend: rest follows taste order, then distance', () => {
    const results = [bar('wine1', 'wine', 100), bar('whisky1', 'whisky', 900), bar('whisky2', 'whisky', 400)]
    const { rest } = buildBarSections({
      tab: 'recommend',
      results,
      visits: [],
      center,
      radiusM,
      taste: { order: ['whisky', 'wine', 'cocktail'], reason: '' },
    })
    expect(ids(rest)).toEqual(['whisky2', 'whisky1', 'wine1'])
  })

  it('recommend: no taste → distance only', () => {
    const results = [bar('a', 'whisky', 900), bar('b', 'wine', 100), bar('c', 'cocktail', 500)]
    const { rest } = buildBarSections({ tab: 'recommend', results, visits: [], center, radiusM, taste: null })
    expect(ids(rest)).toEqual(['b', 'c', 'a'])
  })

  it('recommend: null distance from Kakao is computed from the center', () => {
    const results = [bar('a', 'wine', null, { lat: lat(700) })]
    const { rest } = buildBarSections({ tab: 'recommend', results, visits: [], center, radiusM, taste: null })
    expect(rest[0].distanceM).toBeGreaterThan(695)
    expect(rest[0].distanceM).toBeLessThan(705)
  })

  it('kind tab: only that kind, no revisit section, visit kept for badges', () => {
    const results = [bar('c1', 'cocktail', 800), bar('w1', 'wine', 100), bar('c2', 'cocktail', 300)]
    const visits = [
      visit(results[0], 3),
      visit({ kakao_id: 'snap', kind: 'cocktail', lat: lat(200) }, 5),
    ]
    const { revisit, rest } = buildBarSections({ tab: 'cocktail', results, visits, center, radiusM, taste: null })
    expect(revisit).toEqual([])
    expect(ids(rest)).toEqual(['snap', 'c2', 'c1'])
    expect(rest.find((i) => i.id === 'c1')?.visit?.avgRating).toBe(3)
  })

  it('kind tab: snapshot-only bars use their stored kind', () => {
    const visits = [
      visit({ kakao_id: 'w', kind: 'wine', lat: lat(100) }, 5),
      visit({ kakao_id: 'k', kind: 'cocktail', lat: lat(200) }, 5),
    ]
    const { rest } = buildBarSections({ tab: 'wine', results: [], visits, center, radiusM, taste: null })
    expect(ids(rest)).toEqual(['w'])
  })

  it('does not mutate inputs', () => {
    const results = [bar('a', 'wine', 900), bar('b', 'wine', 100)]
    const copy = [...results]
    buildBarSections({ tab: 'recommend', results, visits: [], center, radiusM, taste: null })
    expect(results).toEqual(copy)
  })
})

describe('visitedList', () => {
  it('includes far bars sorted by distance', () => {
    const visits = [
      visit({ kakao_id: 'far', kind: 'wine', lat: lat(10000) }, 4),
      visit({ kakao_id: 'near', kind: 'wine', lat: lat(300) }, 4),
    ]
    const list = visitedList(visits, center)
    expect(ids(list)).toEqual(['near', 'far'])
    expect(list[0].phone).toBeNull()
    expect(list[1].distanceM).toBeGreaterThan(9900)
  })
})
