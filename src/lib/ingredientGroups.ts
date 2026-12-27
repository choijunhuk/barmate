import type { Ingredient } from '../types'
import { CATCH_ALL_IDS } from './bar'
import { TWINS, barName, ingredientTerms } from './barNames'
import { closest } from './typo'

const INITIALS = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ']
const PLAIN: Record<string, string> = { ㄲ: 'ㄱ', ㄸ: 'ㄷ', ㅃ: 'ㅂ', ㅆ: 'ㅅ', ㅉ: 'ㅈ' }

export const EXTRA_GROUP = '레시피에 없는 술'

// 가나다 묶음 이름 — 된소리는 예사소리에 합치고, 한글이 아니면 '기타'
export function initialOf(name: string): string {
  const code = name.trim().charCodeAt(0) - 0xac00
  if (!(code >= 0 && code < 11172)) return '기타'
  const initial = INITIALS[Math.floor(code / 588)]
  return PLAIN[initial] ?? initial
}

// 재료를 가나다순으로 묶는다. query는 이름·브랜드(미도리 → 멜론 리큐어) 또는 초성 한 글자(ㄹ).
export function groupIngredients(ingredients: readonly Ingredient[], query = ''): { key: string; items: Ingredient[] }[] {
  const q = barName(query)
  const initial = /^[ㄱ-ㅎ]$/.test(q) ? PLAIN[q] ?? q : ''
  const groups = new Map<string, Ingredient[]>()
  const sorted = ingredients.filter((i) => !TWINS[i.id]).sort((a, b) => a.name_ko.localeCompare(b.name_ko, 'ko'))
  let found = sorted.filter((i) => initial ? initialOf(i.name_ko) === initial
    : !q || ingredientTerms(i).some((t) => barName(t).includes(q)))
  if (!found.length && !initial) {
    const near = new Set(closest(q, sorted.flatMap((i) => ingredientTerms(i).map((t) => ({ key: barName(t), id: i.id })))).hits.map((h) => h.id))
    found = sorted.filter((i) => near.has(i.id))
  }
  for (const i of found) {
    const key = CATCH_ALL_IDS.has(i.id) ? EXTRA_GROUP : initialOf(i.name_ko)
    groups.set(key, [...(groups.get(key) ?? []), i])
  }
  const rank = (key: string) => key === EXTRA_GROUP ? -1 : key === '기타' ? 99 : INITIALS.indexOf(key)
  return [...groups].map(([key, items]) => ({ key, items })).sort((a, b) => rank(a.key) - rank(b.key))
}
