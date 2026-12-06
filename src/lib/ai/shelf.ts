import type { Ingredient } from '../../types'
import type { ShelfCandidate } from './types'

export const SHELF_SYSTEM = `너는 홈바 선반 사진 판독기다. 사진에 보이는 술병·믹서를 모두 찾아 JSON만 출력한다.
형식: {"bottles": [{"name_en": string, "name_ko": string|null, "kind": "spirit"|"liqueur"|"mixer"|"wine"|"other", "confidence": "high"|"medium"|"low"}]}
- 라벨이 명확히 읽히는 병만. 흐릿하면 제외하거나 confidence를 "low"로
- 같은 병이 여러 개 보여도 1번만
- 병이 하나도 없으면 {"bottles": []}
- JSON 외 텍스트 금지`

export const SHELF_USER_TEXT = '이 선반에 있는 병들을 모두 알려줘.'
export const SHELF_MAX_TOKENS = 1500

export interface ShelfAiResult {
  bottles?: {
    name_en: string
    name_ko: string | null
    kind: string
    confidence: 'high' | 'medium' | 'low'
  }[]
}

// 빈 문자열은 includes('')가 항상 true라 첫 재료에 붙는다 — 실제 이름일 때만 비교.
const clean = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')

export function matchShelf(
  result: ShelfAiResult,
  ingredients: Pick<Ingredient, 'id' | 'name_ko' | 'name_en'>[],
): ShelfCandidate[] {
  const candidates: ShelfCandidate[] = []
  for (const b of result.bottles ?? []) {
    const en = clean(b.name_en)
    const ko = clean(b.name_ko)
    if (!en && !ko) continue
    const needle = en.toLowerCase()
    const hit = ingredients.find((i) => {
      const name = (i.name_en ?? '').toLowerCase()
      const byEn = needle !== '' && name !== '' && (needle.includes(name) || name.includes(needle))
      const byKo = ko !== '' && (i.name_ko ?? '').includes(ko)
      return byEn || byKo
    })
    candidates.push({
      detected_name: ko || en,
      confidence: b.confidence,
      matched_ingredient_id: hit?.id ?? null,
      matched_name: hit?.name_ko ?? null,
    })
  }
  return candidates
}
