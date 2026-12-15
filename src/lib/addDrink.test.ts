import { describe, it, expect } from 'vitest'
import { parseAddDrink } from './addDrink'

describe('parseAddDrink', () => {
  it('rejects non-objects', () => {
    expect(parseAddDrink(null)).toBeNull()
    expect(parseAddDrink(undefined)).toBeNull()
    expect(parseAddDrink([])).toBeNull()
    expect(parseAddDrink('네그로니')).toBeNull()
    expect(parseAddDrink(42)).toBeNull()
  })

  it('rejects blank, missing, non-string and over-long names', () => {
    expect(parseAddDrink({ name: '   ' })).toBeNull()
    expect(parseAddDrink({})).toBeNull()
    expect(parseAddDrink({ name: 5 })).toBeNull()
    expect(parseAddDrink({ name: 'a'.repeat(81) })).toBeNull()
  })

  it('accepts a 80-char name and trims it', () => {
    expect(parseAddDrink({ name: 'a'.repeat(80) })).toEqual({ name: 'a'.repeat(80) })
    expect(parseAddDrink({ name: ` ${'a'.repeat(80)} ` })).toEqual({ name: 'a'.repeat(80) })
  })

  it('keeps kind and id together and trims the name', () => {
    expect(parseAddDrink({ name: ' 네그로니 ', kind: 'cocktail', id: 'negroni' })).toEqual({
      name: '네그로니',
      kind: 'cocktail',
      id: 'negroni',
    })
  })

  it('drops kind and id when kind is invalid', () => {
    expect(parseAddDrink({ name: 'A', kind: 'beer', id: 'x' })).toEqual({ name: 'A' })
  })

  it('drops kind and id when either is missing or id is empty/non-string', () => {
    expect(parseAddDrink({ name: 'A', kind: 'wine' })).toEqual({ name: 'A' })
    expect(parseAddDrink({ name: 'A', id: 'x' })).toEqual({ name: 'A' })
    expect(parseAddDrink({ name: 'A', kind: 'wine', id: '' })).toEqual({ name: 'A' })
    expect(parseAddDrink({ name: 'A', kind: 'wine', id: 3 })).toEqual({ name: 'A' })
  })

  it('accepts an image for the diary and ignores invalid attachments', () => {
    const photo = new File(['photo'], 'label.jpg', { type: 'image/jpeg' })
    expect(parseAddDrink({ name: '새 술', photo })).toEqual({ name: '새 술', photo })
    expect(parseAddDrink({ name: '새 술', photo: new File(['text'], 'x.txt', { type: 'text/plain' }) })).toEqual({ name: '새 술' })
  })

  it('does not carry extra keys' , () => {
    expect(parseAddDrink({ name: 'A', extra: 1 })).toEqual({ name: 'A' })
  })
})
