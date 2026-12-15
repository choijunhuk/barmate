import { describe, expect, it } from 'vitest'
import type { Cocktail, Spirit, Wine } from '../types'
import { personalRecommendations } from './personalRecommendations'

const wine = (id: string, sweetness: number): Wine => ({
  id, name_ko: id, name_en: id, type: 'red', grape_varieties: [], country: '', region: '',
  vintage_note: '', sweetness, acidity: 3, body: 3, tannin: 3, abv: 12,
  avg_price_krw: 20000, price_tier: 'mid', description_ko: '', beginner_friendly: true,
  image_url: null, serving_temp_min: 16, serving_temp_max: 18, open_shelf_life_days: 4,
  glass_type: 'bordeaux', price_note: '',
})

describe('personalRecommendations', () => {
  it('prioritizes an unrated wine similar to one given 5 stars', () => {
    const wines = [wine('favorite', 2), wine('close', 2), wine('far', 5)]
    const picks = personalRecommendations({ 'wine:favorite': 5 }, wines, [], [])
    expect(picks.map((pick) => pick.id)).toEqual(['close', 'far'])
    expect(picks[0].reason).toContain('favorite')
  })

  it('does not recommend rated items or use low scores as favorites', () => {
    const wines = [wine('disliked', 2), wine('other', 2)]
    expect(personalRecommendations({ 'wine:disliked': 2 }, wines, [], [])).toEqual([])
    expect(personalRecommendations({ 'wine:disliked': 5, 'wine:other': 1 }, wines, [], [])).toEqual([])
  })

  it('finds similar spirits and cocktails within their base category', () => {
    const spirit = { id: 'gin-a', category: 'gin', subcategory: 'dry', flavor_notes: ['citrus'] } as Spirit
    const otherSpirit = { ...spirit, id: 'gin-b' }
    const cocktail = { id: 'gin-drink-a', base_spirit_category: 'gin', sweetness: 2, technique: 'shake' } as Cocktail
    const otherCocktail = { ...cocktail, id: 'gin-drink-b' }
    const picks = personalRecommendations(
      { 'spirit:gin-a': 4, 'cocktail:gin-drink-a': 5 },
      [], [spirit, otherSpirit], [cocktail, otherCocktail],
    )
    expect(picks.map((pick) => pick.id).sort()).toEqual(['gin-b', 'gin-drink-b'])
  })
})

it('uses diary reviews across drink types and avoids a second copy of a detail rating', () => {
  const wines = [wine('liked', 2), wine('near', 2), wine('other', 5)]
  const entries = [
    { wine_id: 'liked', spirit_id: null, cocktail_id: null, rating: 5 },
    { wine_id: 'liked', spirit_id: null, cocktail_id: null, rating: 1 },
  ] as Parameters<typeof personalRecommendations>[5]
  expect(personalRecommendations({}, wines, [], [], 3, entries)).toEqual([])
  const picks = personalRecommendations({ 'wine:liked': 5 }, wines, [], [], 3, entries)
  expect(picks.map((pick) => pick.id)).toEqual(['near', 'other'])
  expect(picks[0].reason).toContain('별점')
})

it('reduces recommendations similar to disliked diary drinks', () => {
  const wines = [wine('liked', 2), wine('disliked', 5), wine('near-liked', 2), wine('near-disliked', 5)]
  const base = personalRecommendations({ 'wine:liked': 5 }, wines, [], [])
  const entries = [{ wine_id: 'disliked', rating: 1 }] as Parameters<typeof personalRecommendations>[5]
  const filtered = personalRecommendations({ 'wine:liked': 5 }, wines, [], [], 3, entries)
  expect(base.some((pick) => pick.id === 'near-disliked')).toBe(true)
  expect(filtered.map((pick) => pick.id)).toEqual(['near-liked'])
})

it('uses spirit and cocktail diary records without suggesting already reviewed items', () => {
  const a = { id: 'gin-a', name_ko: '진 A', category: 'gin', subcategory: 'dry', flavor_notes: [] } as unknown as Spirit
  const b = { ...a, id: 'gin-b', name_ko: '진 B' }
  const c = { id: 'drink-a', name_ko: '드링크 A', base_spirit_category: 'gin', sweetness: 2, technique: 'shake' } as Cocktail
  const d = { ...c, id: 'drink-b', name_ko: '드링크 B' }
  const entries = [{ spirit_id: 'gin-a', rating: 5 }, { cocktail_id: 'drink-a', rating: 4 }] as Parameters<typeof personalRecommendations>[5]
  const picks = personalRecommendations({}, [], [a, b], [c, d], 3, entries)
  expect(picks.map((pick) => pick.id).sort()).toEqual(['drink-b', 'gin-b'])
  expect(picks.every((pick) => pick.reason.includes('마신 기록'))).toBe(true)
})

it('uses explicit diary tags only when a candidate shares a catalog descriptor', () => {
  const liked = { ...wine('liked', 2), grape_varieties: ['시라'] }
  const tagged = { ...wine('tagged', 2), grape_varieties: ['시라'] }
  const other = { ...wine('other', 2), grape_varieties: ['카베르네 소비뇽'] }
  const entries = [{ wine_id: 'liked', rating: 5, tags: ['시라', '시라'], one_liner: '카베르네가 좋아요' }] as Parameters<typeof personalRecommendations>[5]
  const picks = personalRecommendations({}, [liked, tagged, other], [], [], 3, entries)
  expect(picks[0]).toMatchObject({ id: 'tagged' })
  expect(picks[0].reason).toContain('#시라')
  expect(picks[1].reason).not.toContain('카베르네')
})
