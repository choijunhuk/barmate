// 자연어 추천 챗: DB 후보 20개를 컨텍스트로 제공, DB 외 와인 추천 금지
// 배포: supabase functions deploy wine-chat
import {
  callClaude,
  consumeQuota,
  corsPreflight,
  extractJson,
  jsonResponse,
  requireUser,
  serviceClient,
} from '../_shared/ai.ts'

interface ChatResult {
  reply: string
  recommendations: { wine_id?: string; cocktail_id?: string; reason: string }[]
}

Deno.serve(async (req) => {
  const pre = corsPreflight(req)
  if (pre) return pre

  const userId = await requireUser(req)
  if (!userId) return jsonResponse({ error: '로그인이 필요해요' }, 401)

  // 입력 검증을 먼저 — 잘못된 요청이 쿼터를 소모하지 않도록
  let body: { message?: string; budget_max?: number; type?: string }
  try {
    body = await req.json()
  } catch {
    return jsonResponse({ error: '잘못된 요청' }, 400)
  }
  const message = body.message?.trim()
  if (!message) return jsonResponse({ error: '메시지가 비어 있어요' }, 400)
  if (message.length > 500) return jsonResponse({ error: '질문이 너무 길어요' }, 400)
  const WINE_TYPES = ['red', 'white', 'sparkling', 'dessert', 'rose']
  if (body.type !== undefined && !WINE_TYPES.includes(body.type))
    return jsonResponse({ error: '알 수 없는 와인 타입이에요' }, 400)
  if (
    body.budget_max !== undefined &&
    (typeof body.budget_max !== 'number' || body.budget_max <= 0)
  )
    return jsonResponse({ error: '예산 값이 올바르지 않아요' }, 400)

  const sb = serviceClient()

  // fail-closed: 요청 파라미터가 영향 주는 어떤 분기보다 먼저 쿼터를 차감.
  // 빈 후보로 끝나도 환불하지 않는다 — 사용자가 조작 가능한 조건(budget_max/type)으로
  // 환불을 강제해 쿼터를 무력화할 수 있으므로. 빈 결과도 1회로 계산.
  if (!(await consumeQuota(sb, userId, 'chat')))
    return jsonResponse({ error: '오늘 대화 횟수(10회)를 다 썼어요. 내일 다시!' }, 429)

  // 후보 필터링: 예산/타입 조건 → 저가부터 다양하게 20개
  let query = sb
    .from('wines')
    .select(
      'id, name_ko, type, grape_varieties, country, sweetness, acidity, body, tannin, avg_price_krw, description_ko, beginner_friendly',
    )
  if (body.budget_max) query = query.lte('avg_price_krw', body.budget_max)
  if (body.type) query = query.eq('type', body.type)
  const { data: candidates, error } = await query.order('avg_price_krw').limit(20)
  if (error) return jsonResponse({ error: error.message }, 500)
  if (!candidates || candidates.length === 0)
    return jsonResponse({
      reply: '조건에 맞는 와인이 없어요. 예산이나 타입을 바꿔볼까요?',
      recommendations: [],
    })

  // BarMate: 유저 홈바 인벤토리 + 만들 수 있는 칵테일 컨텍스트
  const { data: inventory } = await sb
    .from('user_bar_inventory')
    .select('ingredient_id, mixers_and_ingredients(name_ko)')
    .eq('user_id', userId)
  const ownedIds = new Set((inventory ?? []).map((i) => i.ingredient_id as string))
  const ownedNames = (inventory ?? [])
    .map((i) => (i as unknown as { mixers_and_ingredients: { name_ko: string } | null }).mixers_and_ingredients?.name_ko)
    .filter(Boolean)

  let cocktailContext = ''
  let cocktailIds = new Set<string>()
  if (ownedIds.size > 0) {
    const [{ data: cocktails }, { data: recipes }, { data: pantry }] = await Promise.all([
      sb.from('cocktails').select('id, name_ko, base_spirit_category, sweetness, abv_estimate, description_ko'),
      sb.from('cocktail_ingredients').select('cocktail_id, ingredient_id, is_optional'),
      sb.from('mixers_and_ingredients').select('id').eq('is_pantry_item', true),
    ])
    const pantryIds = new Set((pantry ?? []).map((p) => p.id as string))
    const required = new Map<string, string[]>()
    for (const r of recipes ?? []) {
      if (r.is_optional || pantryIds.has(r.ingredient_id as string)) continue
      const list = required.get(r.cocktail_id as string) ?? []
      list.push(r.ingredient_id as string)
      required.set(r.cocktail_id as string, list)
    }
    const makeable = (cocktails ?? []).filter((c) => {
      const req = required.get(c.id as string) ?? []
      return req.length > 0 && req.every((i) => ownedIds.has(i))
    })
    cocktailIds = new Set(makeable.map((c) => c.id as string))
    if (makeable.length > 0) {
      cocktailContext = `\n## 사용자 홈바 보유 재료\n${ownedNames.join(', ')}\n## 보유 재료로 지금 만들 수 있는 칵테일 (cocktail_id로 추천 가능)\n${JSON.stringify(makeable)}`
    }
  }

  const system = `너는 BarMate의 소믈리에 겸 바텐더다. 아래 목록에 있는 와인·칵테일만 추천할 수 있다.
**절대 규칙: 목록에 없는 와인/칵테일/재료를 지어내거나 언급하지 마라. wine_id/cocktail_id는 반드시 목록의 id를 그대로 써라.**
사용자가 "집에 있는 걸로"라고 하면 보유 재료로 만들 수 있는 칵테일에서만 골라라. 보유 재료 밖의 재료가 필요한 레시피는 제안하지 마라.
사용자 상황(음식, 날씨, 기분, 예산)에 맞춰 1~3개를 고르고 이유를 한국어로 친근하게 설명한다.
JSON만 출력: {"reply": "전체 답변 (친근한 한국어, 2~3문장)", "recommendations": [{"wine_id": "..." 또는 "cocktail_id": "...", "reason": "한 줄 이유"}]}

## 와인 후보 목록
${JSON.stringify(candidates)}${cocktailContext}`

  try {
    const text = await callClaude({
      system,
      content: [{ type: 'text', text: message }],
      maxTokens: 800,
    })
    const result = extractJson<ChatResult>(text)
    // DB 외 항목 방어: 후보에 없는 id 제거 (와인·칵테일 양쪽)
    const validWineIds = new Set(candidates.map((c) => c.id as string))
    result.recommendations = (result.recommendations ?? []).filter(
      (r) =>
        (r.wine_id && validWineIds.has(r.wine_id)) ||
        (r.cocktail_id && cocktailIds.has(r.cocktail_id)),
    )
    return jsonResponse(result)
  } catch (e) {
    console.error(e)
    return jsonResponse({ error: '답변 생성에 실패했어요. 다시 물어봐 주세요 🙏' }, 502)
  }
})
