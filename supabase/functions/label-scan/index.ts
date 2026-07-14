// 라벨 스캔: 사진 → Claude 비전 → 와인 정보 추출(JSON 강제) → DB 매칭 시도
// 배포: supabase functions deploy label-scan
import {
  callClaude,
  consumeQuota,
  corsPreflight,
  extractJson,
  jsonResponse,
  requireUser,
  serviceClient,
} from '../_shared/ai.ts'

interface ScanResult {
  found: boolean
  name_en: string | null
  name_ko: string | null
  grape: string | null
  country: string | null
  confidence: 'high' | 'medium' | 'low'
}

const SYSTEM = `너는 와인 라벨 판독기다. 라벨 사진에서 정보를 추출해 JSON만 출력한다.
형식: {"found": bool, "name_en": string|null, "name_ko": string|null, "grape": string|null, "country": string|null, "confidence": "high"|"medium"|"low"}
- 라벨이 흐리거나 와인이 아니면 found=false
- 추측하지 말 것. 확실하지 않은 필드는 null, confidence를 낮출 것
- JSON 외 텍스트 금지`

Deno.serve(async (req) => {
  const pre = corsPreflight(req)
  if (pre) return pre

  const userId = await requireUser(req)
  if (!userId) return jsonResponse({ error: '로그인이 필요해요' }, 401)

  const sb = serviceClient()
  if (!(await consumeQuota(sb, userId, 'scan')))
    return jsonResponse({ error: '오늘 스캔 횟수(5회)를 다 썼어요. 내일 다시!' }, 429)

  let body: { image_base64?: string; media_type?: string }
  try {
    body = await req.json()
  } catch {
    return jsonResponse({ error: '잘못된 요청' }, 400)
  }
  if (!body.image_base64) return jsonResponse({ error: '이미지가 없어요' }, 400)

  try {
    const text = await callClaude({
      system: SYSTEM,
      content: [
        {
          type: 'image',
          source: {
            type: 'base64',
            media_type: body.media_type ?? 'image/jpeg',
            data: body.image_base64,
          },
        },
        { type: 'text', text: '이 와인 라벨을 판독해줘.' },
      ],
    })
    const result = extractJson<ScanResult>(text)

    // DB 매칭: 영문명 단어 겹침으로 탐색
    let matchedWineId: string | null = null
    if (result.found && result.name_en) {
      const { data: wines } = await sb.from('wines').select('id, name_en, name_ko')
      const needle = result.name_en.toLowerCase()
      const hit = (wines ?? []).find(
        (w) =>
          needle.includes((w.name_en as string).toLowerCase()) ||
          (w.name_en as string).toLowerCase().includes(needle),
      )
      matchedWineId = (hit?.id as string) ?? null
    }

    return jsonResponse({ ...result, matched_wine_id: matchedWineId })
  } catch (e) {
    console.error(e)
    return jsonResponse(
      { error: '라벨을 읽지 못했어요. 라벨이 잘 보이게 다시 찍어주세요 📷' },
      502,
    )
  }
})
