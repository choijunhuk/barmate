import type { SpiritCategory } from '../../types'
import type { CompressOptions } from '../cellar'

export type MenuKind = 'cocktail' | 'wine' | 'spirit' | 'beer' | 'non_alcoholic' | 'other'
export type MenuStrength = 'light' | 'medium' | 'strong'

export interface MenuItem {
  name: string
  name_ko: string | null
  kind: MenuKind
  base: SpiritCategory | null
  sweetness: number | null
  strength: MenuStrength | null
  price_krw: number | null
  desc: string | null
}

export type DrinkKind = 'wine' | 'spirit' | 'cocktail'

export interface MenuMatch {
  kind: DrinkKind
  id: string
  name_ko: string
}

export type Named = { id: string; name_ko: string; name_en: string }

export interface MenuDb {
  wines: (Named & { sweetness: number | null })[]
  spirits: (Named & { sweetness: number | null; category: SpiritCategory })[]
  cocktails: (Named & { sweetness: number | null; base_spirit_category: SpiritCategory })[]
}

export const MENU_SYSTEM = `너는 바 메뉴판 판독기다. 사진에 적힌 술 메뉴를 모두 찾아 JSON만 출력한다.
형식: {"items": [{"name": string, "name_ko": string|null, "kind": "cocktail"|"wine"|"spirit"|"beer"|"non_alcoholic"|"other", "base": "whisky"|"gin"|"rum"|"vodka"|"tequila"|"liqueur"|"brandy"|"soju_premium"|"traditional"|"other"|null, "sweetness": 1-5|null, "strength": "light"|"medium"|"strong"|null, "price_krw": number|null, "desc": string|null}]}
- 술 항목만. 음식·안주·디저트는 제외
- name은 메뉴판에 적힌 그대로. 한글 표기가 따로 있으면 name_ko, 없으면 null
- sweetness(단맛 1–5)와 strength(도수감)는 설명이나 잘 알려진 레시피로 추정하고, 모르면 null
- base는 칵테일·스피릿의 베이스 술 종류. 소주는 "soju_premium", 막걸리·약주·청주·복분자주 같은 전통주는 "traditional"(kind는 "spirit"). 위 목록에 없거나 모르면 null
- price_krw는 원 단위 정수. 가격이 천 원 단위로 보이면(예: 18) ×1000, 애매하면 null
- desc는 메뉴판에 적힌 짧은 설명. 없으면 null
- 최대 40개
- 술 메뉴가 하나도 없으면 {"items": []}
- JSON 외 텍스트 금지`

export const MENU_USER_TEXT = '이 메뉴판의 술 메뉴를 모두 알려줘.'
export const MENU_MAX_TOKENS = 3000
// 메뉴판은 글씨가 작아 라벨보다 큰 해상도로 보낸다
export const MENU_IMAGE: CompressOptions = { maxEdge: 1600, quality: 0.85, maxBytes: 15 * 1024 * 1024 }
export const MENU_PAGE_LIMIT = 40
export const MENU_TOTAL_LIMIT = 80

const TEXT_MAX = 60
const KINDS: readonly MenuKind[] = ['cocktail', 'wine', 'spirit', 'beer', 'non_alcoholic', 'other']
const BASES: readonly SpiritCategory[] = ['whisky', 'gin', 'rum', 'vodka', 'tequila', 'liqueur', 'brandy', 'soju_premium', 'traditional', 'other']
const STRENGTHS: readonly MenuStrength[] = ['light', 'medium', 'strong']
const MIN_MATCH_LEN = 3

export function normalizeName(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, ' ')
}

// 모델 출력은 믿지 않는다 — 문자열은 trim·길이 제한, 숫자는 유한한 number만.
const text = (v: unknown): string | null => {
  if (typeof v !== 'string') return null
  const t = v.trim().slice(0, TEXT_MAX).trim()
  return t === '' ? null : t
}

const oneOf = <T extends string>(v: unknown, allowed: readonly T[]): T | null =>
  typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : null

const intInRange = (v: unknown, min: number, max: number): number | null => {
  if (typeof v !== 'number' || !Number.isFinite(v)) return null
  const n = Math.round(v)
  return n >= min && n <= max ? n : null
}

export function parseMenuItems(raw: unknown): MenuItem[] {
  const list = (raw as { items?: unknown } | null)?.items
  if (!Array.isArray(list)) return []
  const out: MenuItem[] = []
  const seen = new Set<string>()
  for (const entry of list) {
    if (out.length >= MENU_PAGE_LIMIT) break
    if (typeof entry !== 'object' || entry === null) continue
    const r = entry as Record<string, unknown>
    const name = text(r.name)
    if (!name) continue
    const key = normalizeName(name)
    if (seen.has(key)) continue
    seen.add(key)
    out.push({
      name,
      name_ko: text(r.name_ko),
      kind: oneOf(r.kind, KINDS) ?? 'other',
      base: oneOf(r.base, BASES),
      sweetness: intInRange(r.sweetness, 1, 5),
      strength: oneOf(r.strength, STRENGTHS),
      price_krw: intInRange(r.price_krw, 1000, 1_000_000),
      desc: text(r.desc),
    })
  }
  return out
}

export function mergeMenuItems(prev: MenuItem[], next: MenuItem[]): MenuItem[] {
  const merged = [...prev]
  const seen = new Set(prev.map((i) => normalizeName(i.name)))
  for (const i of next) {
    if (merged.length >= MENU_TOTAL_LIMIT) break
    const key = normalizeName(i.name)
    if (seen.has(key)) continue
    seen.add(key)
    merged.push(i)
  }
  return merged
}

// 3글자 미만은 includes가 아무 이름에나 붙으므로 비교에서 뺀다.
const usable = (names: (string | null | undefined)[]): string[] =>
  names.map((n) => normalizeName(n ?? '')).filter((n) => n.length >= MIN_MATCH_LEN)

// 술 종류·와인 색/품종·칵테일 계열처럼 특정 제품을 가리키지 않는 이름.
// 메뉴 줄이 이런 이름이면 이름에 그 말이 들어 있는 제품에 붙이지 않는다.
const GENERIC_MENU_NAMES = new Set([
  'gin', 'rum', 'vodka', 'whisky', 'whiskey', 'tequila', 'brandy',
  'red', 'white', 'rose', 'rosé', 'sparkling', 'house wine', 'prosecco', 'champagne', 'cava',
  'pinot grigio', 'red wine', 'white wine', 'sparkling wine', 'chardonnay', 'sauvignon blanc', 'cabernet sauvignon', 'merlot', 'pinot noir', 'riesling',
  'shiraz', 'syrah', 'malbec', 'moscato', 'highball', 'sour',
  '진', '럼', '보드카', '위스키', '데킬라', '브랜디', '레드', '화이트', '로제', '스파클링', '하우스 와인',
  '피노 그리지오', '레드 와인', '화이트 와인', '스파클링 와인', '프로세코', '샴페인', '샤르도네', '소비뇽 블랑', '카베르네 소비뇽', '까베르네 소비뇽', '메를로',
  '피노 누아', '리슬링', '쉬라즈', '말벡', '모스카토', '하이볼', '사워',
])

// short의 단어들이 long 안에 연속된 온전한 단어로 들어 있는가 ("original"의 "gin"은 아님)
function containsWholeTokens(long: string, short: string): boolean {
  const l = long.split(' ')
  const s = short.split(' ')
  for (let i = 0; i + s.length <= l.length; i++) {
    if (s.every((tok, j) => l[i + j] === tok)) return true
  }
  return false
}

function partialMatch(m: string, t: string): boolean {
  if (m.length >= t.length) return containsWholeTokens(m, t) // DB 이름이 메뉴 줄 안에 있음
  return !GENERIC_MENU_NAMES.has(m) && containsWholeTokens(t, m) // 메뉴 이름이 더 짧음
}

// 부분일치가 얼마나 구체적인가: 겹치는 단어가 많을수록, 남는 단어가 적을수록 높다 (일치 안 하면 null).
// "House Espresso Martini"는 Martini(1단어)보다 Espresso Martini(2단어)에 붙어야 한다.
function partialScore(m: string, t: string): number | null {
  if (!partialMatch(m, t)) return null
  const mw = m.split(' ').length
  const tw = t.split(' ').length
  return Math.min(mw, tw) * 100 - Math.abs(mw - tw)
}

export interface MatchOptions {
  // 부분일치 최고점이 서로 다른 상품끼리 같으면(예: "Johnnie Walker" → 레드·블랙·그린) 고르지 않고 null.
  // 매대 스캔은 맞춘 상품의 시세와 비교하고 그 id로 가격을 기억하므로 DB 순서로 하나를 고르면 안 된다.
  rejectTies?: boolean
}

export function matchMenuItem(item: MenuItem, db: MenuDb, opts: MatchOptions = {}): MenuMatch | null {
  let kind: DrinkKind
  let rows: Named[]
  if (item.kind === 'cocktail') {
    kind = 'cocktail'
    rows = db.cocktails
  } else if (item.kind === 'wine') {
    kind = 'wine'
    rows = db.wines
  } else if (item.kind === 'spirit') {
    kind = 'spirit'
    rows = db.spirits
  } else {
    return null
  }
  const hit = matchByName([item.name, item.name_ko], rows, opts)
  return hit ? { kind, id: hit.id, name_ko: hit.name_ko } : null
}

// 이름 목록(영문·한글 등)으로 DB 행 하나를 찾는다: 정확히 같은 이름 → 가장 구체적인 단어 단위 부분일치.
// 메뉴판 스캔과 매대 스캔이 함께 쓴다.
export function matchByName<T extends Named>(
  names: (string | null | undefined)[],
  rows: readonly T[],
  opts: MatchOptions = {},
): T | null {
  const mine = usable(names)
  if (mine.length === 0) return null
  const theirs = (r: Named) => usable([r.name_en, r.name_ko])
  let hit = rows.find((r) => theirs(r).some((t) => mine.includes(t)))
  if (!hit) {
    // 부분일치는 가장 구체적인 후보로 (동점이면 DB 순서, rejectTies면 고르지 않음)
    let best = -Infinity
    let tied = false
    for (const r of rows) {
      for (const t of theirs(r)) {
        for (const m of mine) {
          const s = partialScore(m, t)
          if (s === null) continue
          if (s > best) {
            best = s
            hit = r
            tied = false
          } else if (s === best && r !== hit) {
            tied = true // 같은 상품의 한글·영문 이름끼리는 동점이 아니다
          }
        }
      }
    }
    if (tied && opts.rejectTies) return null
  }
  return hit ?? null
}
