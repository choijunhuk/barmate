import { describe, expect, it } from 'vitest'
import type { Ingredient } from '../types'
import seed from '../data/seed/ingredients.json'
import substitutions from '../data/seed/substitutions.json'
import { TWINS } from './barNames'
import { EXTRA_GROUP, groupIngredients, initialOf } from './ingredientGroups'

const ingredients = seed as Ingredient[]
const ids = (query: string) => groupIngredients(ingredients, query).flatMap((g) => g.items.map((i) => i.id))

describe('재료 고르기 목록', () => {
  it('초성으로 묶고 된소리는 예사소리에 합친다', () => {
    expect(['라임즙', '꿀시럽', '쑥', '4종 비터스', 'Rum'].map(initialOf)).toEqual(['ㄹ', 'ㄱ', 'ㅅ', '기타', '기타'])
  })
  it('레시피에 없는 술이 먼저, 나머지는 가나다순', () => {
    const groups = groupIngredients(ingredients)
    expect(groups[0].key).toBe(EXTRA_GROUP)
    const names = groups.slice(1).flatMap((g) => g.items.map((i) => i.name_ko))
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'ko')))
    expect(groups.map((g) => g.key)).not.toContain('기타')
  })
  it('이름·브랜드·초성으로 찾는다', () => {
    expect(ids('크랜베리')).toEqual(['cranberry-juice'])
    expect(ids('미도리')).toEqual(['melon-liqueur'])
    expect(ids('Overproof')).toEqual(['ba-overproof-rum'])
    expect(ids('ㄹ')).toContain('lime-juice')
    expect(ids('ㄹ')).not.toContain('cola')
    expect(ids('크림베리주스')).toEqual(['cranberry-juice'])
    expect(ids('없는재료')).toEqual([])
  })
  it('숨긴 같은 재료는 보이는 재료로 대체된다', () => {
    for (const [id, shown] of Object.entries(TWINS)) {
      expect(ids('')).not.toContain(id)
      expect(ids('')).toContain(shown)
      expect(substitutions.some((s) => s.original_id === id && s.substitute_id === shown && s.quality !== 'emergency'), id).toBe(true)
    }
  })
  it('모든 재료 이름이 한글로 시작하고 겹치지 않는다', () => {
    expect(ingredients.filter((i) => initialOf(i.name_ko) === '기타').map((i) => i.name_ko)).toEqual([])
    expect(new Set(ingredients.map((i) => i.name_ko)).size).toBe(ingredients.length)
  })
})
