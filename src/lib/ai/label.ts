import { matchByName, type Named } from './menu'
import type { ScanResult } from './types'

// 라벨 스캔: 사진 속 병마다 라벨을 읽는다. 병이 여러 개 찍혀도 각각 돌려준다.
export const LABEL_SYSTEM = `너는 주류 라벨 판독기다. 사진 속 술병마다 라벨을 읽어 JSON만 출력한다.
형식: {"items": [{"kind": "wine"|"spirit", "name_en": string|null, "name_ko": string|null, "grape": string|null, "category": string|null, "country": string|null, "confidence": "high"|"medium"|"low"}]}
- 병이 여러 개면 병마다 하나씩, 왼쪽부터. 같은 제품이 여러 병이면 1번만. 최대 8개
- kind: 와인(스파클링·샴페인·포트 포함)이면 "wine", 위스키/진/럼/보드카/데킬라/리큐르/브랜디/소주 등 증류주·리큐르면 "spirit"
- name_en은 라벨의 브랜드와 제품명 그대로(예: "Old Parr 12 Year Old", "Kirkland Signature Marlborough Sauvignon Blanc"). 빈티지 연도는 넣지 않는다
- name_ko는 라벨에 한글 표기가 보이거나 국내에서 흔히 부르는 이름을 확실히 알 때만, 아니면 null
- grape는 와인일 때만 (품종), category는 spirit일 때만 (whisky|gin|rum|vodka|tequila|liqueur|brandy)
- 라벨 글씨를 읽지 못한 병은 넣지 않는다. 술병이 하나도 없으면 {"items": []}
- 추측하지 말 것. 확실하지 않은 필드는 null, confidence를 낮출 것
- JSON 외 텍스트 금지`

export const LABEL_USER_TEXT = '사진 속 술 라벨을 모두 판독해줘.'
export const LABEL_MAX_TOKENS = 1500
export const LABEL_LIMIT = 8

export type LabelItem = Omit<ScanResult, 'matched_wine_id' | 'matched_spirit_id'>

const TEXT_MAX = 80
const CONFIDENCE = ['high', 'medium', 'low'] as const

// 모델 출력은 믿지 않는다 — 문자열은 trim·길이 제한, 열거값은 허용 목록만.
const text = (v: unknown): string | null => {
  if (typeof v !== 'string') return null
  const t = v.trim().slice(0, TEXT_MAX).trim()
  return t === '' ? null : t
}

// "Frontera Cabernet Sauvignon 2022"처럼 연도가 붙으면 DB 이름과 단어 단위로 안 맞는다.
const dropVintage = (name: string | null): string | null => {
  if (name === null) return null
  const t = name.replace(/(^|\s)(19|20)\d{2}(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim()
  return t === '' ? null : t
}

export function parseLabelItems(raw: unknown): LabelItem[] {
  const list = (raw as { items?: unknown } | null)?.items
  if (!Array.isArray(list)) return []
  const out: LabelItem[] = []
  const seen = new Set<string>()
  for (const entry of list) {
    if (out.length >= LABEL_LIMIT) break
    if (typeof entry !== 'object' || entry === null) continue
    const r = entry as Record<string, unknown>
    const name_en = dropVintage(text(r.name_en))
    const name_ko = dropVintage(text(r.name_ko))
    if (!name_en && !name_ko) continue
    const key = `${name_en ?? ''}|${name_ko ?? ''}`.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    const kind = r.kind === 'spirit' ? 'spirit' : 'wine'
    out.push({
      found: true,
      kind,
      name_en,
      name_ko,
      grape: kind === 'wine' ? text(r.grape) : null,
      category: kind === 'spirit' ? text(r.category) : null,
      country: text(r.country),
      confidence: CONFIDENCE.find((c) => c === r.confidence) ?? 'low',
    })
  }
  return out
}

// 메뉴판·매대 스캔과 같은 이름 매칭(영문·한글, 단어 단위, 종류 이름만으로는 안 붙임).
// 브랜드만 읽혀 여러 제품에 똑같이 맞으면 고르지 않는다 — 엉뚱한 술 상세로 보내지 않기 위해.
// AI가 종류를 잘못 볼 수 있어(포트 와인을 증류주로 등) 읽은 종류에서 못 찾으면 다른 쪽도 본다.
export function matchLabel(item: LabelItem, wines: readonly Named[], spirits: readonly Named[]): ScanResult {
  const names = [item.name_en, item.name_ko]
  const find = (kind: 'wine' | 'spirit') =>
    matchByName(names, kind === 'wine' ? wines : spirits, { rejectTies: true })?.id ?? null
  const first = item.kind === 'spirit' ? 'spirit' : 'wine'
  const firstId = find(first)
  const secondId = firstId ? null : find(first === 'wine' ? 'spirit' : 'wine')
  const id = (kind: 'wine' | 'spirit') => (kind === first ? firstId : secondId)
  return { ...item, matched_wine_id: id('wine'), matched_spirit_id: id('spirit') }
}
