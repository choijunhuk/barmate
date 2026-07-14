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
  recommendations: { wine_id: string; reason: string }[]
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

  const system = `너는 WineMate의 소믈리에다. 아래 후보 목록에 있는 와인만 추천할 수 있다.
**절대 규칙: 후보 목록에 없는 와인을 지어내거나 언급하지 마라. wine_id는 반드시 목록의 id를 그대로 써라.**
사용자 상황(음식, 날씨, 기분, 예산)에 맞춰 1~3개를 고르고 이유를 한국어로 친근하게 설명한다.
JSON만 출력: {"reply": "전체 답변 (친근한 한국어, 2~3문장)", "recommendations": [{"wine_id": "...", "reason": "한 줄 이유"}]}

## 후보 목록
${JSON.stringify(candidates)}`

  try {
    const text = await callClaude({
      system,
      content: [{ type: 'text', text: message }],
      maxTokens: 800,
    })
    const result = extractJson<ChatResult>(text)
    // DB 외 와인 방어: 후보에 없는 id 제거
    const validIds = new Set(candidates.map((c) => c.id as string))
    result.recommendations = (result.recommendations ?? []).filter((r) =>
      validIds.has(r.wine_id),
    )
    return jsonResponse(result)
  } catch (e) {
    console.error(e)
    return jsonResponse({ error: '답변 생성에 실패했어요. 다시 물어봐 주세요 🙏' }, 502)
  }
})
