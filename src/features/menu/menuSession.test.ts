import { describe, it, expect, beforeEach } from 'vitest'
import { saveMenuSession, loadMenuSession, clearMenuSession, MENU_SESSION_TTL_MS } from './menuSession'
import type { MenuItem } from '../../lib/ai/menu'

const item: MenuItem = {
  name: 'Negroni',
  name_ko: '네그로니',
  kind: 'cocktail',
  base: 'gin',
  sweetness: 2,
  strength: 'strong',
  price_krw: 18000,
  desc: null,
}

const save = (placeId: string | null, savedAt = 1_000) =>
  saveMenuSession({ placeId, items: [item], pages: 2, savedAt })

beforeEach(() => clearMenuSession())

describe('menuSession', () => {
  it('restores what was saved for the same place', () => {
    save('bar-1')
    expect(loadMenuSession('bar-1', 2_000)).toEqual({ placeId: 'bar-1', items: [item], pages: 2, savedAt: 1_000 })
  })

  it('returns null for a different place', () => {
    save('bar-1')
    expect(loadMenuSession('bar-2', 2_000)).toBeNull()
    expect(loadMenuSession(null, 2_000)).toBeNull()
  })

  it('restores a barless session only for a barless open', () => {
    save(null)
    expect(loadMenuSession(null, 2_000)?.items).toEqual([item])
  })

  it('expires after the TTL but not at the boundary', () => {
    save('bar-1', 1_000)
    expect(loadMenuSession('bar-1', 1_000 + MENU_SESSION_TTL_MS)).not.toBeNull()
    expect(loadMenuSession('bar-1', 1_000 + MENU_SESSION_TTL_MS + 1)).toBeNull()
  })

  it('is empty after clearMenuSession', () => {
    save('bar-1')
    clearMenuSession()
    expect(loadMenuSession('bar-1', 2_000)).toBeNull()
  })
})
