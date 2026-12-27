import type { Spirit } from '../types'
import { isPlainVodkaName } from './plainVodka'

// Product-specific mappings are reviewed separately from broad style rules.
const KNOWN: Record<string, string> = {
  'midori-melon': 'melon-liqueur',
  'open-liqueur-midori-melon-liqueur-fruit-liqueur': 'melon-liqueur',
  campari: 'campari',
  aperol: 'aperol',
  cointreau: 'cointreau-liqueur',
  kahlua: 'coffee-liqueur',
  'baileys-original': 'irish-cream',
  disaronno: 'amaretto',
  jagermeister: 'herbal-liqueur',
  'malibu-coconut': 'ba-coconut-rum',
  'grand-marnier-cordon-rouge': 'ba-grand-marnier',
  'martini-rosso': 'sweet-vermouth',
  'bombay-sapphire': 'gin-london-dry',
  'roku-gin': 'gin-botanical',
  'tanqueray-no-ten': 'gin-dry',
  'havana-club-3': 'rum-white',
  'zacapa-23': 'rum-dark',
  'hendricks-gin': 'gin-botanical',
  'monkey-47': 'gin-botanical',
  'grey-goose': 'vodka-plain',
  'smirnoff-red': 'vodka-plain',
  'chamisul-fresh': 'soju-chamisul',
  'chamisul-original': 'soju-chamisul',
  'jangsu-saeng-makgeolli': 'makgeolli-jangsu',
}

export function spiritIngredientId(spirit: Spirit): string | undefined {
  const { id, category } = spirit
  const name = spirit.name_en.toLowerCase()
  const style = (spirit.subcategory ?? '').toLowerCase()
  const country = (spirit.country ?? '').toLowerCase()
  if (KNOWN[id]) return KNOWN[id]

  if (category === 'vodka') return isPlainVodkaName(name) ? 'vodka-plain' : undefined

  if (category === 'whisky') {
    if (/bourbon/.test(style)) return 'bourbon'
    if (/tennessee/.test(style)) return 'tennessee-whiskey'
    if (/rye/.test(style)) return 'rye-whiskey'
    if (/japanese/.test(style)) return 'whisky-japanese'
    if (/irish/.test(style)) return 'ba-irish-whiskey'
    if (/scotch|single_malt|blended/.test(style) && (spirit.peat_level ?? 0) >= 3) return 'scotch-peated'
    if (/single_malt/.test(style)) return 'whisky-single-malt'
    if (/blended/.test(style) && /scotland|스코틀랜드/.test(country)) return 'whisky-blended-scotch'
    if (/scotch/.test(style) && /blended/i.test(name)) return 'whisky-blended-scotch'
    return undefined
  }

  if (category === 'gin') {
    if (/sloe gin/i.test(name)) return 'ba-sloe-gin'
    if (/old tom gin/i.test(name)) return 'ba-old-tom-gin'
    if (/navy strength gin/i.test(name)) return 'ba-navy-strength-gin'
    if (/london dry gin/i.test(name) && !/flavou?red|infused|citrus|lemon|orange|berry|pink|peach|rhubarb/.test(name)) return 'gin-london-dry'
    if (/\bdry gin\b/i.test(name) && !/flavou?red|infused|citrus|lemon|orange|berry|pink|peach|rhubarb/.test(name)) return 'gin-dry'
    return undefined
  }

  if (category === 'rum') {
    if (/cachaça|cachaca|카샤사/i.test(name + style)) return 'ba-cachaca'
    if (/coconut/i.test(name)) return 'ba-coconut-rum'
    if (/spiced/i.test(name + style)) return 'rum-spiced'
    if (/white|blanca|blanco|silver|3 años|3 anos/i.test(name)) return 'rum-white'
    if (/gold|añejo|anejo|aged/i.test(name + style)) return 'rum-gold'
    if (/dark|black/i.test(name)) return 'rum-dark'
    return undefined
  }

  if (category === 'tequila') {
    if (/mezcal|메스칼/i.test(name + style)) return 'ba-mezcal'
    if (/reposado/i.test(name + style)) return 'tequila-reposado'
    if (/blanco|silver|plata/i.test(name + style)) return 'tequila-blanco'
    return undefined
  }

  if (category === 'brandy') {
    if (/pisco|피스코/i.test(name + style)) return 'ba-pisco'
    if (style === 'cognac') return 'ba-cognac'
    if (style === 'calvados') return 'ba-apple-brandy'
    return undefined
  }

  if (category === 'liqueur' || category === 'other' && style === 'vermouth') {
    if (/sloe gin/.test(name)) return 'ba-sloe-gin'
    if (/triple sec/.test(name)) return 'triple-sec'
    if (/limoncello/.test(name)) return 'ba-limoncello'
    if (/maraschino liqueur/.test(name)) return 'maraschino-liqueur'
    if (/honey liqueur/.test(name)) return 'ba-honey-liqueur'
    if (/pear liqueur/.test(name)) return 'ba-pear-liqueur'
    if (/apricot liqueur/.test(name)) return 'ba-apricot-liqueur'
    if (/blue cura[cç]ao/.test(name)) return 'ba-blue-curacao'
    if (/melon liqueur/i.test(name) && !/sour|cocktail/i.test(name)) return 'melon-liqueur'
    if (/coffee liqueur/i.test(name)) return 'coffee-liqueur'
    if (/peach liqueur/i.test(name)) return 'peach-liqueur'
    if (/elderflower liqueur/i.test(name)) return 'elderflower-liqueur'
    if (/amaretto/i.test(name)) return 'amaretto'
    if (/sweet vermouth|vermouth rosso|rosso vermouth/i.test(name)) return 'sweet-vermouth'
    if (/dry vermouth/i.test(name)) return 'dry-vermouth'
    if (/irish cream liqueur/i.test(name)) return 'irish-cream'
    return undefined
  }

  if (category === 'soju_premium') return style === '증류식' ? 'soju-distilled' : undefined

  if (category === 'other') {
    if (style === '바이주') return 'baijiu'
    if (style === '맥주') return 'ba-beer'
    if (style === '사케') return 'ba-sake'
    if (style === '사이더') return 'ba-apple-cider'
  }
  return undefined
}
