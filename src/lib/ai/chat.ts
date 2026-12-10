// 자연어 추천 챗의 순수 로직 (서버 Edge Function에서 이전)
import { matchAll, type CanMakeContext } from '../canMake'
import type { Cocktail, Wine, WineType } from '../../types'
import { AiError, type ChatResult } from './types'

export interface ChatOptions {
  budget_max?: number
  type?: WineType
}

export const EMPTY_CANDIDATES_REPLY = '조건에 맞는 와인이 없어요. 예산이나 타입을 바꿔볼까요?'
export const CHAT_MAX_TOKENS = 800

const WINE_TYPES: string[] = ['red', 'white', 'sparkling', 'dessert', 'rose']

export function validateChatInput(message: string, options: ChatOptions): string | null {
  const m = message.trim()
  if (!m) return '메시지가 비어 있어요'
  if (m.length > 500) return '질문이 너무 길어요'
  const { type, budget_max: b } = options
  if (type !== undefined && !WINE_TYPES.includes(type)) return '알 수 없는 와인 타입이에요'
  if (b !== undefined && (typeof b !== 'number' || !Number.isFinite(b) || b <= 0))
    return '예산 값이 올바르지 않아요'
  return null
}

export function pickWineCandidates(wines: Wine[], options: ChatOptions): (Wine & { avg_price_krw: number })[] {
  return wines
    .filter((w): w is Wine & { avg_price_krw: number } => w.avg_price_krw != null)
    .filter((w) => !options.budget_max || w.avg_price_krw <= options.budget_max)
    .filter((w) => !options.type || w.type === options.type)
    .sort((a, b) => a.avg_price_krw - b.avg_price_krw)
    .slice(0, 20)
}

export function pickMakeableCocktails(ctx: CanMakeContext): Cocktail[] {
  if (ctx.ownedIngredientIds.size === 0) return []
  return matchAll(ctx)
    .filter((m) => m.status === 'ready' && m.substitutionsUsed.length === 0)
    .map((m) => m.cocktail)
}

export function ownedIngredientNames(ctx: CanMakeContext): string[] {
  return ctx.ingredients.filter((i) => ctx.ownedIngredientIds.has(i.id)).map((i) => i.name_ko)
}

export function buildChatSystem(wines: Wine[], cocktails: Cocktail[], ownedNames: string[]): string {
  const wineRows = wines.map((w) => ({
    id: w.id,
    name_ko: w.name_ko,
    type: w.type,
    grape_varieties: w.grape_varieties,
    country: w.country,
    sweetness: w.sweetness,
    acidity: w.acidity,
    body: w.body,
    tannin: w.tannin,
    avg_price_krw: w.avg_price_krw,
    description_ko: w.description_ko,
    beginner_friendly: w.beginner_friendly,
  }))
  const cocktailRows = cocktails.map((c) => ({
    id: c.id,
    name_ko: c.name_ko,
    base_spirit_category: c.base_spirit_category,
    sweetness: c.sweetness,
    abv_estimate: c.abv_estimate,
    description_ko: c.description_ko,
  }))
  const cocktailContext =
    cocktails.length > 0
      ? `\n## 사용자 홈바 보유 재료\n${ownedNames.join(', ')}\n## 보유 재료로 지금 만들 수 있는 칵테일 (cocktail_id로 추천 가능)\n${JSON.stringify(cocktailRows)}`
      : ''

  return `너는 BarMate의 소믈리에 겸 바텐더다. 아래 목록에 있는 와인·칵테일만 추천할 수 있다.
**절대 규칙: 목록에 없는 와인/칵테일/재료를 지어내거나 언급하지 마라. wine_id/cocktail_id는 반드시 목록의 id를 그대로 써라.**
사용자가 "집에 있는 걸로"라고 하면 보유 재료로 만들 수 있는 칵테일에서만 골라라. 보유 재료 밖의 재료가 필요한 레시피는 제안하지 마라.
사용자 상황(음식, 날씨, 기분, 예산)에 맞춰 1~3개를 고르고 이유를 한국어로 친근하게 설명한다.
JSON만 출력: {"reply": "전체 답변 (친근한 한국어, 2~3문장)", "recommendations": [{"wine_id": "..." 또는 "cocktail_id": "...", "reason": "한 줄 이유"}]}

## 와인 후보 목록
${JSON.stringify(wineRows)}${cocktailContext}`
}

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

// DB 외 항목 방어: 후보에 없는 id 제거, 항목은 새 객체로 재구성
export function filterRecommendations(
  raw: unknown,
  wineIds: Set<string>,
  cocktailIds: Set<string>,
): ChatResult {
  if (!isPlainObject(raw) || typeof raw.reply !== 'string') throw new AiError('bad_response')
  const recommendations: ChatResult['recommendations'] = []
  if (Array.isArray(raw.recommendations)) {
    for (const r of raw.recommendations) {
      if (!isPlainObject(r)) continue
      const rec: ChatResult['recommendations'][number] = {
        reason: typeof r.reason === 'string' ? r.reason : '',
      }
      if (typeof r.wine_id === 'string' && wineIds.has(r.wine_id)) rec.wine_id = r.wine_id
      if (typeof r.cocktail_id === 'string' && cocktailIds.has(r.cocktail_id)) rec.cocktail_id = r.cocktail_id
      if (rec.wine_id === undefined && rec.cocktail_id === undefined) continue
      recommendations.push(rec)
    }
  }
  return { reply: raw.reply, recommendations }
}
