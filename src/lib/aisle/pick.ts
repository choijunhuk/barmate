import type { Channel, PriceRecord, Spirit, UserProfile, Wine } from '../../types'
import type { AisleItem } from '../ai/aisle'
import { matchMenuItem, type MenuDb, type MenuItem, type MenuMatch } from '../ai/menu'
import { rankMenu, type MenuTaste } from '../menuPick'
import { tasteDistance } from '../recommend'
import { compareShelfPrice, verdictText, type ShelfComparison } from './compare'
import type { ProductKind, SeenPrice } from './seenPrices'

// 매대 추천: 메뉴판 취향 점수(rankMenu)에 가격 비교 점수를 더해 "살 만한 술"을 고른다.
// 기기 안에서만 도는 순수 로직 — 서버·AI로 아무것도 보내지 않는다.

export const AISLE_PICK_LIMIT = 3
export const WINE_FIT_DISTANCE = 2.5 // 취향 테스트 결과와 이 거리 안이면 "잘 맞아요"
export const WINE_FIT_BONUS = 1.5
// 진열대는 대부분 한 종류라 "자주 즐기는 스피릿"(2점) 하나로는 모든 병에 배지가 붙는다 — 그보다 한 가지 이유가 더 있어야 한다.
export const LIKELY_MIN_SCORE = 2.5

const VALUE_SCORE = { best: 3, fair: 1, pricier: -2, unknown: 0 } as const

// 취향 테스트 거리 계산에 와인 속성 전체가 필요하다.
export interface AisleDb extends MenuDb {
  wines: Wine[]
  spirits: (MenuDb['spirits'][number] & Pick<Spirit, 'volume_ml'>)[] // 병 용량(시세 비교 기준)
}

export interface AisleContext {
  db: AisleDb
  taste: MenuTaste
  profile: UserProfile | null
  here: Channel | null
  prices: ReadonlyMap<string, PriceRecord[]> // productKey → 그 상품의 기록 시세
  seen: SeenPrice[]
  now: Date
}

export interface AisleRow {
  item: AisleItem
  index: number
  match: MenuMatch | null
  compare: ShelfComparison | null // DB 상품이고 가격을 읽었을 때만
  pastRating: number | null
  warn: boolean // 전에 ★2 이하
  likely: boolean // 좋아할 것 같아요
  reasons: string[] // 취향 이유 최대 2개
  valueReason: string | null // 가격 이유 ("롯데마트보다 5% 싸요" 등)
  score: number // 취향 + 가격
}

export const productKey = (kind: ProductKind, id: string) => `${kind}:${id}`

const isProduct = (m: MenuMatch | null): m is MenuMatch & { kind: ProductKind } =>
  m !== null && (m.kind === 'wine' || m.kind === 'spirit')

// 매대 항목을 메뉴 항목 모양으로. 스피릿은 스피릿 DB, 와인은 와인 DB에서만 찾는다(맥주·기타는 매칭 안 함).
function toMenuItem(item: AisleItem): MenuItem {
  return {
    name: item.name,
    name_ko: item.name_ko,
    kind: item.kind,
    base: null,
    sweetness: null,
    strength: null,
    price_krw: item.price_krw,
    desc: null,
  }
}

// 이름이 여러 상품에 똑같이 맞으면(브랜드만 읽힘 등) 어느 상품으로도 보지 않는다 —
// 엉뚱한 상품 시세와 비교하거나 그 id로 가격을 기억하면 다음 비교까지 오염된다. (메뉴판 스캔은 DB 순서로 하나를 고른다)
export function aisleMatch(item: AisleItem, db: MenuDb): MenuMatch | null {
  return matchMenuItem(toMenuItem(item), db, { rejectTies: true })
}

// DB와 맞으면 베이스·단맛을 DB 값으로 채운다(AI 추정보다 정확).
function enrich(item: AisleItem, db: MenuDb): MenuItem {
  const menuItem = toMenuItem(item)
  const match = aisleMatch(item, db)
  // 애매해서 붙이지 않은 항목은 rankMenu 안의 매칭도 DB 순서로 붙이지 못하게 '기타'로 넘긴다
  if (!match) return matchMenuItem(menuItem, db) ? { ...menuItem, kind: 'other' } : menuItem
  if (match.kind === 'spirit') {
    const s = db.spirits.find((x) => x.id === match.id)
    if (s) return { ...menuItem, base: s.category, sweetness: s.sweetness }
  }
  if (match.kind === 'wine') {
    const w = db.wines.find((x) => x.id === match.id)
    if (w) return { ...menuItem, sweetness: w.sweetness }
  }
  return menuItem
}

function wineFits(match: MenuMatch | null, ctx: AisleContext): boolean {
  if (match?.kind !== 'wine' || !ctx.profile?.onboarding_completed) return false
  const wine = ctx.db.wines.find((w) => w.id === match.id)
  return wine !== undefined && wine.sweetness != null && wine.acidity != null && wine.body != null && tasteDistance(ctx.profile, wine) <= WINE_FIT_DISTANCE
}

export function rankAisle(items: AisleItem[], ctx: AisleContext): { rows: AisleRow[]; picks: AisleRow[] } {
  // 매장에서는 "오늘 밤 마신 술 빼기"가 의미 없다
  const { rows: menuRows } = rankMenu(
    items.map((i) => enrich(i, ctx.db)),
    ctx.taste,
    ctx.db,
    { includeTonight: true },
  )

  const rows: AisleRow[] = menuRows.map((r) => {
    const item = items[r.index]
    const match = r.match
    const compare =
      isProduct(match) && item.price_krw !== null
        ? compareShelfPrice({
            price: item.price_krw,
            volumeMl: item.volume_ml,
            kind: match.kind,
            refMl: match.kind === 'spirit' ? ctx.db.spirits.find((s) => s.id === match.id)?.volume_ml : undefined,
            here: ctx.here,
            records: ctx.prices.get(productKey(match.kind, match.id)) ?? [],
            seen: ctx.seen.filter((s) => s.kind === match.kind && s.id === match.id),
            now: ctx.now,
          })
        : null
    const fits = wineFits(match, ctx)
    const tasteScore = r.score + (fits ? WINE_FIT_BONUS : 0)
    const reasons = [...r.reasons, ...(fits ? ['취향 테스트 결과와 잘 맞아요'] : [])].slice(0, 2)
    const pickable = (r.pastRating === null || r.pastRating >= 3) && r.reasons.length > 0 && r.score >= LIKELY_MIN_SCORE
    const verdict = compare?.verdict ?? 'unknown'
    return {
      item,
      index: r.index,
      match,
      compare,
      pastRating: r.pastRating,
      warn: r.warn,
      likely: !r.warn && (pickable || fits),
      reasons,
      valueReason: compare && verdict !== 'unknown' ? verdictText(compare).text : null,
      score: tasteScore + VALUE_SCORE[verdict],
    }
  })

  const isBest = (r: AisleRow) => r.compare?.verdict === 'best'
  const picks = ctx.taste.hasSignal
    ? rows
        .filter((r) => !r.warn && r.compare?.verdict !== 'pricier' && (r.likely || isBest(r)))
        .sort((a, b) => b.score - a.score || a.index - b.index)
        .slice(0, AISLE_PICK_LIMIT)
    : rows
        .filter(isBest)
        .sort((a, b) => (a.compare?.diffPct ?? 0) - (b.compare?.diffPct ?? 0) || a.index - b.index)
        .slice(0, AISLE_PICK_LIMIT)
        .map((r) => ({ ...r, reasons: [] })) // 취향 정보가 없으면 이유는 가격만
  return { rows, picks }
}
