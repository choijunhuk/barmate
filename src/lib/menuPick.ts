import type { CellarEntry, SpiritCategory, UserProfile } from '../types'
import { matchMenuItem, normalizeName } from './ai/menu'
import type { DrinkKind, MenuDb, MenuItem, MenuMatch } from './ai/menu'
import { TASTE_WINDOW } from './barTaste'
import { SPIRIT_CATEGORY_LABEL } from './spirit'

// 메뉴판 추천: 셀러 기록·프로필로 기기 안에서 취향을 계산하고 메뉴 항목에 점수를 매긴다.
// 서버·AI로 아무것도 보내지 않는 순수 로직이다.

export const MENU_PICK_LIMIT = 3

const KIND_LABEL: Record<DrinkKind, string> = { cocktail: '칵테일', wine: '와인', spirit: '스피릿' }
const DRINK_KINDS: readonly DrinkKind[] = ['cocktail', 'wine', 'spirit']

// 평점과 기록의 최신순 위치(0이 가장 최근). id와 이름 두 경로로 찾은 평점 중 더 최근 것을 고를 때 쓴다.
export interface RatedRecord {
  rating: number
  rank: number
}

export interface MenuTaste {
  kind: Record<DrinkKind, number>
  base: Partial<Record<SpiritCategory, number>>
  sweetness: number | null
  ratedById: Map<string, RatedRecord> // `${kind}:${id}` → 가장 최근 평점
  ratedByName: Map<string, RatedRecord> // normalizeName(이름) → 가장 최근 평점
  tonightById: Map<string, RatedRecord> // 오늘 밤 기록한 술의 `${kind}:${id}` → 오늘 밤 가장 최근 평점
  tonightByName: Map<string, RatedRecord> // 오늘 밤 기록한 술의 normalizeName(이름) → 오늘 밤 가장 최근 평점
  hasSignal: boolean
}

export interface MenuRow {
  item: MenuItem
  index: number
  match: MenuMatch | null
  pastRating: number | null
  warn: boolean // 전에 ★2 이하로 평가한 술
  drankTonight: boolean // 오늘 밤 이미 기록한 술 — 기본으로 추천에서 뺀다
  score: number
  reasons: string[]
}

export interface MenuRankOptions {
  includeTonight?: boolean // 오늘 밤 마신 술도 추천에 넣기 (기본 false)
}

// 자정을 넘긴 술자리도 같은 밤으로 본다: 이 시각 전이면 어제 기록까지 "오늘 밤".
export const TONIGHT_CUTOFF_HOUR = 6

function localDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function tonightDates(now: Date): Set<string> {
  const dates = new Set([localDate(now)])
  if (now.getHours() < TONIGHT_CUTOFF_HOUR) {
    const yesterday = new Date(now)
    yesterday.setDate(yesterday.getDate() - 1)
    dates.add(localDate(yesterday))
  }
  return dates
}

function ratingWeight(rating: number): number {
  if (rating >= 4) return 2
  if (rating === 3) return 1
  return 0
}

type Resolved = { kind: DrinkKind; id: string; name_ko: string; name_en: string; sweetness: number | null; base: SpiritCategory | null }

function resolveEntry(e: CellarEntry, db: MenuDb): Resolved | null {
  if (e.wine_id) {
    const w = db.wines.find((x) => x.id === e.wine_id)
    return w ? { kind: 'wine', id: w.id, name_ko: w.name_ko, name_en: w.name_en, sweetness: w.sweetness, base: null } : null
  }
  if (e.spirit_id) {
    const s = db.spirits.find((x) => x.id === e.spirit_id)
    return s ? { kind: 'spirit', id: s.id, name_ko: s.name_ko, name_en: s.name_en, sweetness: s.sweetness, base: s.category } : null
  }
  if (e.cocktail_id) {
    const c = db.cocktails.find((x) => x.id === e.cocktail_id)
    return c ? { kind: 'cocktail', id: c.id, name_ko: c.name_ko, name_en: c.name_en, sweetness: c.sweetness, base: c.base_spirit_category } : null
  }
  return null
}

function entryIdKey(e: CellarEntry): string | null {
  if (e.wine_id) return `wine:${e.wine_id}`
  if (e.spirit_id) return `spirit:${e.spirit_id}`
  if (e.cocktail_id) return `cocktail:${e.cocktail_id}`
  return null
}

const byNewest = (a: CellarEntry, b: CellarEntry) => (a.drank_at < b.drank_at ? 1 : a.drank_at > b.drank_at ? -1 : 0)

export function computeMenuTaste(
  entries: CellarEntry[],
  profile: UserProfile | null,
  db: MenuDb,
  now: Date = new Date(),
): MenuTaste {
  const sorted = [...entries].sort(byNewest)
  const tonight = tonightDates(now)

  // 평가 기록: 창 제한 없이, 최신 기록이 이긴다 (최신순이라 먼저 들어간 값을 유지).
  const ratedById = new Map<string, RatedRecord>()
  const ratedByName = new Map<string, RatedRecord>()
  const tonightById = new Map<string, RatedRecord>()
  const tonightByName = new Map<string, RatedRecord>()
  for (const [rank, e] of sorted.entries()) {
    const idKey = entryIdKey(e)
    const isTonight = tonight.has(e.drank_at.slice(0, 10))
    const rec: RatedRecord = { rating: e.rating, rank }
    if (idKey && !ratedById.has(idKey)) ratedById.set(idKey, rec)
    if (idKey && isTonight && !tonightById.has(idKey)) tonightById.set(idKey, rec)
    const resolved = resolveEntry(e, db)
    // 한글·영문 이름 모두로 찾는다 (AI가 종류를 잘못 읽어 DB 매칭이 안 돼도 영문 메뉴 이름으로 평점을 찾도록)
    const names = resolved ? [resolved.name_ko, resolved.name_en] : idKey ? [] : [e.custom_wine_name ?? '']
    for (const n of names) {
      const name = normalizeName(n ?? '')
      if (!name) continue
      if (!ratedByName.has(name)) ratedByName.set(name, rec)
      if (isTonight && !tonightByName.has(name)) tonightByName.set(name, rec)
    }
  }

  const kind: Record<DrinkKind, number> = { cocktail: 0, wine: 0, spirit: 0 }
  const base: Partial<Record<SpiritCategory, number>> = {}
  let sweetSum = 0
  let weightSum = 0
  for (const e of sorted.slice(0, TASTE_WINDOW)) {
    const w = ratingWeight(e.rating)
    if (w === 0) continue
    const r = resolveEntry(e, db)
    if (!r) continue
    kind[r.kind] += w
    if (r.base) base[r.base] = (base[r.base] ?? 0) + w
    if (r.sweetness != null) {
      sweetSum += r.sweetness * w
      weightSum += w
    }
  }

  const sweetness =
    weightSum > 0 ? sweetSum / weightSum : profile?.onboarding_completed ? profile.taste_sweetness : null

  const hasSignal =
    DRINK_KINDS.some((k) => kind[k] > 0) ||
    Object.values(base).some((v) => (v ?? 0) > 0) ||
    sweetness !== null ||
    ratedById.size > 0 ||
    ratedByName.size > 0

  return { kind, base, sweetness, ratedById, ratedByName, tonightById, tonightByName, hasSignal }
}

// DB 매칭 id와 메뉴 이름(영문·한글)으로 찾은 평점 중 가장 최근 기록의 평점.
// (DB에서 고른 기록 뒤에 같은 술을 이름으로 직접 입력했다면 그 나중 평점이 이긴다)
function lookupRating(
  item: MenuItem,
  match: MenuMatch | null,
  byId: Map<string, RatedRecord>,
  byName: Map<string, RatedRecord>,
): number | null {
  const hits: RatedRecord[] = []
  if (match) {
    const r = byId.get(`${match.kind}:${match.id}`)
    if (r) hits.push(r)
  }
  for (const name of [item.name, item.name_ko]) {
    if (!name) continue
    const r = byName.get(normalizeName(name))
    if (r) hits.push(r)
  }
  if (hits.length === 0) return null
  return hits.reduce((newest, r) => (r.rank < newest.rank ? r : newest)).rating
}

function scoreRow(item: MenuItem, index: number, taste: MenuTaste, db: MenuDb): MenuRow {
  const match = matchMenuItem(item, db)
  // 오늘 밤 마신 술이면 오늘 밤 평점이 기준이다 (이유 "오늘 ★n"·경고가 실제 오늘 평점을 말하도록).
  const tonightRating = lookupRating(item, match, taste.tonightById, taste.tonightByName)
  const drankTonight = tonightRating !== null
  const pastRating = tonightRating ?? lookupRating(item, match, taste.ratedById, taste.ratedByName)
  let score = 0
  const reasons: string[] = []

  if (pastRating !== null && pastRating >= 4) {
    score += 6
    reasons.push(`${drankTonight ? '오늘' : '전에'} ★${pastRating} 줬어요`)
  }

  if (item.kind === 'cocktail' || item.kind === 'wine' || item.kind === 'spirit') {
    const mine = taste.kind[item.kind]
    if (mine > 0) {
      const max = Math.max(taste.kind.cocktail, taste.kind.wine, taste.kind.spirit)
      if (mine === max) {
        score += 2
        reasons.push(`자주 즐기는 ${KIND_LABEL[item.kind]}`)
      } else {
        score += 0.5
      }
    }
  }

  if (item.base && (taste.base[item.base] ?? 0) > 0) {
    score += 1.5
    const label = SPIRIT_CATEGORY_LABEL[item.base]
    reasons.push(item.kind === 'cocktail' ? `좋아하는 ${label} 베이스` : `좋아하는 ${label}`)
  }

  if (item.sweetness !== null && taste.sweetness !== null) {
    const diff = Math.abs(item.sweetness - taste.sweetness)
    if (diff <= 1) {
      score += 1
      reasons.push('단맛이 취향에 맞아요')
    } else if (diff >= 3) {
      score -= 2
    }
  }

  return {
    item,
    index,
    match,
    pastRating,
    warn: pastRating !== null && pastRating <= 2,
    drankTonight,
    score,
    reasons: reasons.slice(0, 2),
  }
}

// 추천 후보 자격 (오늘 밤 제외 여부와 별개): ★2 이하가 아니고, 이유가 있고, 점수 1 이상.
export function isPickable(r: MenuRow): boolean {
  return (r.pastRating === null || r.pastRating >= 3) && r.reasons.length > 0 && r.score >= 1
}

export function rankMenu(
  items: MenuItem[],
  taste: MenuTaste,
  db: MenuDb,
  options: MenuRankOptions = {},
): { rows: MenuRow[]; picks: MenuRow[] } {
  const rows = items.map((item, index) => scoreRow(item, index, taste, db))
  const picks = taste.hasSignal
    ? rows
        .filter((r) => options.includeTonight || !r.drankTonight)
        .filter(isPickable)
        .sort((a, b) => b.score - a.score || a.index - b.index)
        .slice(0, MENU_PICK_LIMIT)
    : []
  return { rows, picks }
}
