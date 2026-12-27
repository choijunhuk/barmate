import { describe, expect, it } from 'vitest'
import type { Spirit } from '../types'
import seed from '../data/seed/spirits.json'
import ingredients from '../data/seed/ingredients.json'
import { spiritIngredientId } from './spiritIngredient'

const spirit = (id: string) => seed.find((s) => s.id === id) as Spirit

describe('catalog bottle to recipe ingredient', () => {
  it.each([
    ['midori-melon', 'melon-liqueur'],
    ['bombay-sapphire', 'gin-london-dry'],
    ['hendricks-gin', 'gin-botanical'],
    ['monkey-47', 'gin-botanical'],
    ['grey-goose', 'vodka-plain'],
    ['smirnoff-red', 'vodka-plain'],
    ['malibu-coconut', 'ba-coconut-rum'],
    ['grand-marnier-cordon-rouge', 'ba-grand-marnier'],
    ['martini-rosso', 'sweet-vermouth'],
    ['open-liqueur-amaretto-lazzaroni-1851-nut-liqueur', 'amaretto'],
    ['open-tequila-del-maguey-vida-clasico', 'ba-mezcal'],
    ['open-brandy-barsol-pisco-quebranta', 'ba-pisco'],
    ['open-liqueur-midori-melon-liqueur-fruit-liqueur', 'melon-liqueur'],
    ['johnnie-walker-black', 'whisky-blended-scotch'],
    ['glenfiddich-12', 'whisky-single-malt'],
    ['wild-turkey-101', 'bourbon'],
    ['jameson', 'ba-irish-whiskey'],
    ['don-julio-blanco', 'tequila-blanco'],
    ['bacardi-carta-blanca', 'rum-white'],
    ['captain-morgan-spiced-gold', 'rum-spiced'],
    ['chamisul-fresh', 'soju-chamisul'],
    ['jangsu-saeng-makgeolli', 'makgeolli-jangsu'],
    ['andong-soju-45', 'soju-distilled'],
    ['open-other-ming-river-sichuan-baijiu', 'baijiu'],
    ['open-other-guinness-draught', 'ba-beer'],
    ['open-other-hakutsuru-blanc', 'ba-sake'],
  ])('%s resolves to %s', (id, expected) => {
    expect(spiritIngredientId(spirit(id))).toBe(expected)
    expect(ingredients.some((i) => i.id === expected)).toBe(true)
  })

  it('does not guess from a flavored vodka or ambiguous liqueur', () => {
    expect(spiritIngredientId({ ...spirit('midori-melon'), id: 'other', name_en: 'Midori Sour', category: 'liqueur', subcategory: '' })).toBeUndefined()
    expect(spiritIngredientId({ ...spirit('absolut-vodka'), id: 'flavored', name_en: 'Citron Vodka' })).toBeUndefined()
    expect(spiritIngredientId({ ...spirit('bombay-sapphire'), id: 'flavored-gin', name_en: 'Bombay Sapphire Premier Cru Murcian Lemon Gin' })).toBeUndefined()
    expect(spiritIngredientId({ ...spirit('johnnie-walker-black'), id: 'unknown-scotch', subcategory: 'scotch', name_en: 'Unknown Scotch' })).toBeUndefined()
    expect(spiritIngredientId({ ...spirit('johnnie-walker-black'), id: 'vsop', category: 'brandy', subcategory: 'cognac', name_en: 'VSOP Cognac' })).toBe('ba-cognac')
  })
})
