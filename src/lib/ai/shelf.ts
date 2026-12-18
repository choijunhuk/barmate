import type { Ingredient, Spirit } from '../../types'
import type { ShelfCandidate } from './types'
import { barNames } from '../barNames'

// 재료 목록을 같이 보내 AI가 브랜드로 종류를 판단하게 한다(Midori → melon-liqueur).
// 이름 대조만으로는 "Jameson Irish Whiskey"처럼 한 단어만 더 붙어도 못 찾는다.
export function shelfSystem(ingredientIds: readonly string[]): string {
  return `너는 홈바 선반 사진 판독기다. 사진에 보이는 술병·믹서를 모두 찾아 JSON만 출력한다.
형식: {"bottles": [{"name_en": string, "name_ko": string|null, "ingredient_id": string|null, "confidence": "high"|"medium"|"low"}]}
- name_en: 라벨의 브랜드와 제품명 그대로(예: "Midori", "Johnnie Walker Blue Label", "Bols Blue Curaçao")
- name_ko: 국내에서 흔히 부르는 이름을 확실히 알 때만(예: "미도리", "조니워커 블루"), 아니면 null
- ingredient_id: 이 병이 칵테일 레시피에서 해당하는 재료를 아래 목록에서 정확히 하나. 브랜드로 종류를 판단한다(Midori → melon-liqueur, Jim Beam → bourbon, Bols Blue Curaçao → ba-blue-curacao). 맞는 재료가 없거나 향을 넣은 제품처럼 맛이 다르면 null
- 라벨이 명확히 읽히는 병만. 흐릿하면 제외하거나 confidence를 "low"로
- 같은 병이 여러 개 보여도 1번만. 병이 하나도 없으면 {"bottles": []}
- JSON 외 텍스트 금지
재료 목록: ${ingredientIds.join(', ')}`
}

export const SHELF_USER_TEXT = '이 선반에 있는 병들을 모두 알려줘.'
export const SHELF_MAX_TOKENS = 1500

export interface ShelfAiResult {
  bottles?: {
    name_en: string
    name_ko: string | null
    ingredient_id?: string | null
    kind?: string
    confidence: 'high' | 'medium' | 'low'
  }[]
}

// 빈 문자열은 includes('')가 항상 true라 첫 재료에 붙는다 — 실제 이름일 때만 비교.
const clean = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')

export function matchShelf(
  result: ShelfAiResult,
  ingredients: Pick<Ingredient, 'id' | 'name_ko' | 'name_en'>[],
  spirits: Spirit[] = [],
): ShelfCandidate[] {
  const names = barNames(ingredients, spirits)
  const candidates: ShelfCandidate[] = []
  for (const b of result.bottles ?? []) {
    const en = clean(b.name_en)
    const ko = clean(b.name_ko)
    if (!en && !ko) continue
    const ids = new Set([names.exact(en), names.exact(ko)].filter(Boolean))
    // 우리 별칭표에 있는 이름이 먼저, 없으면 AI가 고른 재료(목록에 있는 id만).
    // 한글과 영어가 서로 다른 종류를 가리키면 사용자에게 선택을 맡긴다.
    const ai = clean(b.ingredient_id)
    if (ids.size === 0 && ai) ids.add(ai)
    const hit = ids.size === 1 ? ingredients.find((i) => ids.has(i.id)) : undefined
    candidates.push({
      detected_name: ko || en,
      confidence: b.confidence,
      matched_ingredient_id: hit?.id ?? null,
      matched_name: hit?.name_ko ?? null,
    })
  }
  return candidates
}
