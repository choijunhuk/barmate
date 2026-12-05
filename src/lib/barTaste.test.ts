import { describe, it, expect } from 'vitest'
import { computeBarTaste, entryBarKind, TASTE_WINDOW } from './barTaste'
import type { CellarEntry, Cocktail, Spirit, SpiritCategory } from '../types'

const spirit = (id: string, category: SpiritCategory) => ({ id, category }) as Spirit
const cocktail = (id: string) => ({ id }) as Cocktail

const SPIRITS = [spirit('s-whisky', 'whisky'), spirit('s-gin', 'gin'), spirit('s-brandy', 'brandy')]
const COCKTAILS = [cocktail('c-1')]

function entry(over: Partial<CellarEntry>): CellarEntry {
  return {
    id: 'e',
    user_id: 'u',
    wine_id: null,
    custom_wine_name: null,
    rating: 5,
    one_liner: '',
    photo_url: null,
    drank_at: '2026-11-01',
    opened_at: null,
    tags: [],
    ...over,
  }
}
const wine = (rating = 5) => entry({ wine_id: 'w-1', rating })
const whisky = (rating = 5) => entry({ spirit_id: 's-whisky', rating })
const cocktailEntry = (rating = 5) => entry({ cocktail_id: 'c-1', rating })

const taste = (entries: CellarEntry[]) => computeBarTaste(entries, SPIRITS, COCKTAILS)

describe('computeBarTaste', () => {
  it('returns null for no entries', () => {
    expect(taste([])).toBeNull()
  })

  it('returns null when every recent entry is rated 2 or lower', () => {
    expect(taste([wine(2), whisky(1)])).toBeNull()
  })

  it('orders kinds by weight', () => {
    const result = taste([whisky(5), whisky(5), wine(5), cocktailEntry(3)])
    expect(result?.order).toEqual(['whisky', 'wine', 'cocktail'])
    expect(result?.reason).toBe('최근 기록에서 위스키·브랜디를 가장 즐겼어요 (2잔)')
  })

  it('breaks ties wine → cocktail → whisky', () => {
    const result = taste([whisky(5), cocktailEntry(5), wine(5)])
    expect(result?.order).toEqual(['wine', 'cocktail', 'whisky'])
    expect(result?.reason).toBe('최근 기록에서 와인을 가장 즐겼어요 (1잔)')
  })

  it('counts gin and cocktails as cocktail', () => {
    const result = taste([entry({ spirit_id: 's-gin', rating: 4 }), cocktailEntry(4)])
    expect(result?.order[0]).toBe('cocktail')
    expect(result?.reason).toBe('최근 기록에서 칵테일·진·럼 같은 스피릿을 가장 즐겼어요 (2잔)')
  })

  it('counts brandy as whisky', () => {
    const result = taste([entry({ spirit_id: 's-brandy', rating: 5 })])
    expect(result?.order[0]).toBe('whisky')
  })

  it('counts custom_wine_name as wine', () => {
    const result = taste([entry({ custom_wine_name: '집 와인', rating: 5 })])
    expect(result?.order[0]).toBe('wine')
  })

  it('skips spirits and cocktails missing from the lists', () => {
    expect(taste([entry({ spirit_id: 'unknown', rating: 5 })])).toBeNull()
    expect(taste([entry({ cocktail_id: 'unknown', rating: 5 })])).toBeNull()
  })

  it('only looks at the 30 most recent', () => {
    const old = entry({ spirit_id: 's-whisky', rating: 5, drank_at: '2020-01-01' })
    const recent = Array.from({ length: TASTE_WINDOW }, () => cocktailEntry(3))
    expect(taste([old, ...recent])?.order).toEqual(['cocktail', 'wine', 'whisky'])
  })

  it('reason counts only weighted entries of the top kind', () => {
    const result = taste([whisky(5), whisky(5), whisky(2)])
    expect(result?.reason).toBe('최근 기록에서 위스키·브랜디를 가장 즐겼어요 (2잔)')
  })

  it('does not mutate the input array', () => {
    const input = [
      entry({ wine_id: 'w', drank_at: '2020-01-01' }),
      entry({ wine_id: 'w', drank_at: '2026-01-01' }),
    ]
    const snapshot = [...input]
    taste(input)
    expect(input).toEqual(snapshot)
  })
})

describe('entryBarKind', () => {
  it('returns null when nothing identifies the entry', () => {
    expect(entryBarKind(entry({ custom_wine_name: '' }), new Map(), new Set())).toBeNull()
  })
})
