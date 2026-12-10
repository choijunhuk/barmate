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
