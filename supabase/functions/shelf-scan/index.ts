// 홈바 선반 스캔: 선반 사진 → 보이는 병들 인식 → 재료 마스터 매칭 후보 반환.
// 저장은 하지 않는다 — 클라이언트에서 사용자가 확인·수정 후 개별 등록 (오인식 방지).
// 배포: supabase functions deploy shelf-scan
import {
  callClaude,
  consumeQuota,
  corsPreflight,
  extractJson,
  jsonResponse,
  requireUser,
  serviceClient,
} from '../_shared/ai.ts'

interface ShelfResult {
  bottles: { name_en: string; name_ko: string | null; kind: string; confidence: 'high' | 'medium' | 'low' }[]
}

const SYSTEM = `너는 홈바 선반 사진 판독기다. 사진에 보이는 술병·믹서를 모두 찾아 JSON만 출력한다.
형식: {"bottles": [{"name_en": string, "name_ko": string|null, "kind": "spirit"|"liqueur"|"mixer"|"wine"|"other", "confidence": "high"|"medium"|"low"}]}
- 라벨이 명확히 읽히는 병만. 흐릿하면 제외하거나 confidence를 "low"로
- 같은 병이 여러 개 보여도 1번만
- 병이 하나도 없으면 {"bottles": []}
- JSON 외 텍스트 금지`

Deno.serve(async (req) => {
  const pre = corsPreflight(req)
  if (pre) return pre

  const userId = await requireUser(req)
  if (!userId) return jsonResponse({ error: '로그인이 필요해요' }, 401)

  let body: { image_base64?: string; media_type?: string }
  try {
    body = await req.json()
  } catch {
    return jsonResponse({ error: '잘못된 요청' }, 400)
  }
  if (!body.image_base64) return jsonResponse({ error: '이미지가 없어요' }, 400)
  if (body.image_base64.length > 4_000_000)
    return jsonResponse({ error: '이미지가 너무 커요. 다시 시도해주세요' }, 413)
  const ALLOWED_MEDIA = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
  const mediaType = body.media_type ?? 'image/jpeg'
  if (!ALLOWED_MEDIA.includes(mediaType))
    return jsonResponse({ error: '지원하지 않는 이미지 형식이에요' }, 400)

  const sb = serviceClient()
  // 선반 스캔도 라벨 스캔과 같은 일일 쿼터(5회) 공유
  if (!(await consumeQuota(sb, userId, 'scan')))
    return jsonResponse({ error: '오늘 스캔 횟수(5회)를 다 썼어요. 내일 다시!' }, 429)

  try {
    const text = await callClaude({
      system: SYSTEM,
      content: [
        {
          type: 'image',
          source: { type: 'base64', media_type: mediaType, data: body.image_base64 },
        },
        { type: 'text', text: '이 선반에 있는 병들을 모두 알려줘.' },
      ],
      maxTokens: 1500,
    })
    const result = extractJson<ShelfResult>(text)

    // 재료 마스터 매칭 (등록 가능한 후보로 변환)
    const { data: ingredients } = await sb
      .from('mixers_and_ingredients')
      .select('id, name_ko, name_en')
    const candidates = (result.bottles ?? []).map((b) => {
      const needle = b.name_en.toLowerCase()
      const hit = (ingredients ?? []).find(
        (i) =>
          needle.includes((i.name_en as string).toLowerCase()) ||
          (i.name_en as string).toLowerCase().includes(needle) ||
          (b.name_ko && (i.name_ko as string).includes(b.name_ko)),
      )
      return {
        detected_name: b.name_ko ?? b.name_en,
        confidence: b.confidence,
        matched_ingredient_id: (hit?.id as string) ?? null,
        matched_name: (hit?.name_ko as string) ?? null,
      }
    })

    return jsonResponse({ candidates })
  } catch (e) {
    console.error(e)
    return jsonResponse(
      { error: '선반을 읽지 못했어요. 병 라벨이 보이게 다시 찍어주세요 📷' },
      502,
    )
  }
})
