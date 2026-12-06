import type { Spirit, Wine } from '../../types'
import type { ScanResult } from './types'

export const LABEL_SYSTEM = `너는 주류 라벨 판독기다. 라벨 사진에서 정보를 추출해 JSON만 출력한다.
형식: {"found": bool, "kind": "wine"|"spirit"|null, "name_en": string|null, "name_ko": string|null, "grape": string|null, "category": string|null, "country": string|null, "confidence": "high"|"medium"|"low"}
- kind: 와인이면 "wine", 위스키/진/럼/보드카/데킬라/리큐르 등 증류주·리큐르면 "spirit"
- grape는 와인일 때만 (품종), category는 spirit일 때만 (whisky|gin|rum|vodka|tequila|liqueur|brandy)
- 라벨이 흐리거나 주류가 아니면 found=false, kind=null
- 추측하지 말 것. 확실하지 않은 필드는 null, confidence를 낮출 것
- JSON 외 텍스트 금지`

export const LABEL_USER_TEXT = '이 와인 라벨을 판독해줘.'

export interface LabelAiResult {
  found: boolean
  kind: 'wine' | 'spirit' | null
  name_en: string | null
  name_ko: string | null
  grape: string | null
  category: string | null
  country: string | null
  confidence: 'high' | 'medium' | 'low'
}

// 영문명 소문자 양방향 부분일치. 빈 이름은 includes('')가 항상 true라 호출 전에 걸러낸다.
function findId(needle: string, rows: { id: string; name_en: string }[]): string | null {
  return (
    rows.find((r) => {
      const name = r.name_en.toLowerCase()
      return name !== '' && (needle.includes(name) || name.includes(needle))
    })?.id ?? null
  )
}

export function matchLabel(
  result: LabelAiResult,
  wines: Pick<Wine, 'id' | 'name_en'>[],
  spirits: Pick<Spirit, 'id' | 'name_en'>[],
): ScanResult {
  const name = typeof result.name_en === 'string' ? result.name_en.trim().toLowerCase() : ''
  let matchedWineId: string | null = null
  let matchedSpiritId: string | null = null
  if (result.found && name) {
    if (result.kind === 'spirit') matchedSpiritId = findId(name, spirits)
    else matchedWineId = findId(name, wines)
  }
  return { ...result, matched_wine_id: matchedWineId, matched_spirit_id: matchedSpiritId }
}
