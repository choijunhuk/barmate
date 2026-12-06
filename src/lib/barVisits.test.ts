import { describe, expect, it } from 'vitest'
import { groupVisits, isRevisit, REVISIT_MIN_AVG } from './barVisits'
import type { BarVisit } from './barVisits'
import type { BarPlace, CellarEntry } from '../types'

const place = (over: Partial<BarPlace> = {}): BarPlace => ({
  kakao_id: 'k1',
  name: '바 하나',
  address: '서울',
  lat: 37.5,
  lng: 127.0,
  kind: 'cocktail',
  place_url: 'https://place.map.kakao.com/1',
  ...over,
})

let seq = 0
const entry = (over: Partial<CellarEntry> = {}): CellarEntry => ({
  id: `e${seq++}`,
  user_id: 'u',
  wine_id: null,
  custom_wine_name: null,
  rating: 4,
  one_liner: '',
  photo_url: null,
  drank_at: '2026-01-01',
  opened_at: null,
  tags: [],
  place: place(),
  ...over,
})

const nameOf = (e: CellarEntry) => e.custom_wine_name

describe('groupVisits', () => {
  it('groups entries by kakao_id', () => {
    const visits = groupVisits(
      [
        entry({ rating: 5, drank_at: '2026-01-01', custom_wine_name: '옛 술' }),
        entry({ rating: 4, drank_at: '2026-02-01', custom_wine_name: '새 술' }),
      ],
      nameOf,
    )
    expect(visits).toHaveLength(1)
    expect(visits[0].avgRating).toBe(4.5)
    expect(visits[0].count).toBe(2)
    expect(visits[0].drinks[0]).toEqual({ name: '새 술', rating: 4 })
  })

  it('uses the latest snapshot', () => {
    const visits = groupVisits(
      [
        entry({ drank_at: '2026-02-01', place: place({ name: '새 이름' }) }),
        entry({ drank_at: '2026-01-01', place: place({ name: '옛 이름' }) }),
      ],
      nameOf,
    )
    expect(visits[0].place.name).toBe('새 이름')
  })

  it('orders bars by most recent visit', () => {
    const visits = groupVisits(
      [
        entry({ drank_at: '2026-01-01', place: place({ kakao_id: 'a' }) }),
        entry({ drank_at: '2026-03-01', place: place({ kakao_id: 'b' }) }),
      ],
      nameOf,
    )
    expect(visits.map((v) => v.place.kakao_id)).toEqual(['b', 'a'])
  })

  it('caps drinks at 3 and skips unnamed', () => {
    const entries = [1, 2, 3, 4, 5].map((d) =>
      entry({ drank_at: `2026-01-0${d}`, custom_wine_name: d === 5 ? null : `술${d}` }),
    )
    const [visit] = groupVisits(entries, nameOf)
    expect(visit.count).toBe(5)
    expect(visit.drinks).toHaveLength(3)
    expect(visit.drinks.map((d) => d.name)).toEqual(['술4', '술3', '술2'])
  })

  it('ignores entries without a valid place', () => {
    const bad = { ...place(), lat: '37' } as unknown as BarPlace
    const visits = groupVisits(
      [entry({ place: undefined }), entry({ place: null }), entry({ place: bad })],
      nameOf,
    )
    expect(visits).toEqual([])
  })

  it('does not mutate the input order', () => {
    const entries = [entry({ drank_at: '2026-01-01' }), entry({ drank_at: '2026-02-01' })]
    const ids = entries.map((e) => e.id)
    groupVisits(entries, nameOf)
    expect(entries.map((e) => e.id)).toEqual(ids)
  })
})

describe('isRevisit', () => {
  const visitOf = (ratings: number[]): BarVisit =>
    groupVisits(
      ratings.map((rating, i) => entry({ rating, drank_at: `2026-01-${String(i + 1).padStart(2, '0')}` })),
      nameOf,
    )[0]

  it('is true for a single 5-star visit', () => {
    expect(isRevisit(visitOf([5]))).toBe(true)
  })
  it('is true at exactly the minimum average', () => {
    expect(REVISIT_MIN_AVG).toBe(4)
    expect(isRevisit(visitOf([4, 4]))).toBe(true)
  })
  it('is false below the minimum average', () => {
    expect(isRevisit(visitOf([4, 4, 4, 4, 4, 4, 4, 4, 4, 3]))).toBe(false)
  })
})
