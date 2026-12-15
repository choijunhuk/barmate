import spirits from '../data/seed/spirit_label_links.json'
import wines from '../data/seed/wine_label_links.json'
import cocktails from '../data/seed/cocktail_photos.json'
import type { BeverageHit } from './search'

const spiritLinks = new Map(Object.entries(spirits))
const wineLinks = new Map<string, string>(Object.entries(wines))
const recipes = new Map(Object.entries(cocktails))
const base = 'https://raw.githubusercontent.com/bar-assistant/data/230f2d223eeac45ea29b104cbb464901b823afcc/data/cocktails'

export function labelPhoto(kind: BeverageHit['kind'], id: string) {
  if (kind === 'cocktail') {
    const photo = recipes.get(id)
    return photo && { url: `${base}/${id}/${photo.file}`, credit: photo.credit }
  }
  const url = (kind === 'wine' ? wineLinks : spiritLinks).get(id)
  return url ? { url, credit: kind === 'wine' ? 'Open Food Facts · CC BY-SA' : new URL(url).hostname } : undefined
}
