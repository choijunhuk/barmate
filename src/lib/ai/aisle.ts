import { normalizeName } from './menu'

// 매대 스캔: 마트 진열대 사진에서 술 상품·가격표 가격·용량을 읽는다.
// (홈바 선반 스캔 shelf.ts와 다르다 — 그쪽은 내 집 병을 재료로 등록한다)

export type AisleKind = 'wine' | 'spirit' | 'beer' | 'other'

export interface AisleItem {
  name: string
  name_ko: string | null
  kind: AisleKind
  price_krw: number | null
  volume_ml: number | null
}

export const AISLE_SYSTEM = `너는 주류 매장 진열대 판독기다. 사진 속 술 상품과 가격표를 찾아 JSON만 출력한다.
형식: {"items": [{"name": string, "name_ko": string|null, "kind": "wine"|"spirit"|"beer"|"other", "price_krw": number|null, "volume_ml": number|null}]}
- 술 상품만. 안주·음료수·잔은 제외
- name은 라벨이나 가격표에 적힌 제품명 그대로. 한글 표기가 따로 보이면 name_ko, 없으면 null
- kind: 와인(스파클링·샴페인 포함)은 "wine", 위스키·진·럼·보드카·데킬라·브랜디·리큐르·소주 같은 증류주와 막걸리·약주·청주·복분자주 같은 전통주는 "spirit"
- price_krw는 그 상품 바로 아래나 옆 가격표의 판매가(원 단위 정수). 할인가와 정가가 같이 있으면 할인가. 어느 상품의 가격표인지 확실하지 않으면 null. 100ml당 같은 단위가격은 쓰지 않는다
- volume_ml은 라벨·가격표에 적힌 용량(1L는 1000). 안 보이면 null
- 같은 상품이 여러 병 보여도 1번만
- 최대 30개
- 술 상품이 하나도 없으면 {"items": []}
- JSON 외 텍스트 금지`

export const AISLE_USER_TEXT = '이 진열대의 술 상품과 가격을 알려줘.'
export const AISLE_MAX_TOKENS = 2500
export const AISLE_PAGE_LIMIT = 30
export const AISLE_TOTAL_LIMIT = 60
export const AISLE_MAX_SHOTS = 6

const TEXT_MAX = 60
const KINDS: readonly AisleKind[] = ['wine', 'spirit', 'beer', 'other']

// 모델 출력은 믿지 않는다 — 문자열은 trim·길이 제한, 숫자는 유한한 number만.
const text = (v: unknown): string | null => {
  if (typeof v !== 'string') return null
  const t = v.trim().slice(0, TEXT_MAX).trim()
  return t === '' ? null : t
}

const intInRange = (v: unknown, min: number, max: number): number | null => {
  if (typeof v !== 'number' || !Number.isFinite(v)) return null
  const n = Math.round(v)
  return n >= min && n <= max ? n : null
}

// 같은 상품의 700ml와 1L는 다른 상품으로 본다(가격 비교가 달라진다).
export function aisleKey(item: Pick<AisleItem, 'name' | 'volume_ml'>): string {
  return `${normalizeName(item.name)}|${item.volume_ml ?? ''}`
}

export function parseAisleItems(raw: unknown): AisleItem[] {
  const list = (raw as { items?: unknown } | null)?.items
  if (!Array.isArray(list)) return []
  const out: AisleItem[] = []
  const seen = new Set<string>()
  for (const entry of list) {
    if (out.length >= AISLE_PAGE_LIMIT) break
    if (typeof entry !== 'object' || entry === null) continue
    const r = entry as Record<string, unknown>
    const name = text(r.name)
    if (!name) continue
    const kind = typeof r.kind === 'string' && (KINDS as readonly string[]).includes(r.kind) ? (r.kind as AisleKind) : 'other'
    const parsed: AisleItem = {
      name,
      name_ko: text(r.name_ko),
      kind,
      price_krw: intInRange(r.price_krw, 1000, 5_000_000),
      volume_ml: intInRange(r.volume_ml, 50, 5000),
    }
    const key = aisleKey(parsed)
    if (seen.has(key)) continue
    seen.add(key)
    out.push(parsed)
  }
  return out
}

export function mergeAisleItems(prev: AisleItem[], next: AisleItem[]): AisleItem[] {
  const merged = [...prev]
  const seen = new Set(prev.map(aisleKey))
  for (const i of next) {
    if (merged.length >= AISLE_TOTAL_LIMIT) break
    const key = aisleKey(i)
    if (seen.has(key)) continue
    seen.add(key)
    merged.push(i)
  }
  return merged
}
