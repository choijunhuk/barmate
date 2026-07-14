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
  kind: 'wine' | 'spirit' | null // BarMate: 스피릿도 인식
  name_en: string | null
  name_ko: string | null
  grape: string | null // 와인: 품종 / 스피릿: null
  category: string | null // 스피릿: whisky|gin|rum|vodka|tequila|liqueur 등
  country: string | null
  confidence: 'high' | 'medium' | 'low'
}

const SYSTEM = `너는 주류 라벨 판독기다. 라벨 사진에서 정보를 추출해 JSON만 출력한다.
형식: {"found": bool, "kind": "wine"|"spirit"|null, "name_en": string|null, "name_ko": string|null, "grape": string|null, "category": string|null, "country": string|null, "confidence": "high"|"medium"|"low"}
- kind: 와인이면 "wine", 위스키/진/럼/보드카/데킬라/리큐르 등 증류주·리큐르면 "spirit"
- grape는 와인일 때만 (품종), category는 spirit일 때만 (whisky|gin|rum|vodka|tequila|liqueur|brandy)
- 라벨이 흐리거나 주류가 아니면 found=false, kind=null
- 추측하지 말 것. 확실하지 않은 필드는 null, confidence를 낮출 것
- JSON 외 텍스트 금지`

Deno.serve(async (req) => {
  const pre = corsPreflight(req)
  if (pre) return pre

  const userId = await requireUser(req)
  if (!userId) return jsonResponse({ error: '로그인이 필요해요' }, 401)

  // 입력 검증을 먼저 — 잘못된 요청이 쿼터를 소모하지 않도록
  let body: { image_base64?: string; media_type?: string }
  try {
    body = await req.json()
  } catch {
    return jsonResponse({ error: '잘못된 요청' }, 400)
  }
  if (!body.image_base64) return jsonResponse({ error: '이미지가 없어요' }, 400)
  // 클라이언트는 900px JPEG로 압축해 보냄(수백 KB) — 비용 폭탄 방지 하드 캡 4MB(base64)
  if (body.image_base64.length > 4_000_000)
    return jsonResponse({ error: '이미지가 너무 커요. 다시 시도해주세요' }, 413)
  const ALLOWED_MEDIA = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
  const mediaType = body.media_type ?? 'image/jpeg'
  if (!ALLOWED_MEDIA.includes(mediaType))
    return jsonResponse({ error: '지원하지 않는 이미지 형식이에요' }, 400)

  const sb = serviceClient()
  if (!(await consumeQuota(sb, userId, 'scan')))
    return jsonResponse({ error: '오늘 스캔 횟수(5회)를 다 썼어요. 내일 다시!' }, 429)

  try {
    const text = await callClaude({
      system: SYSTEM,
      content: [
        {
          type: 'image',
          source: {
            type: 'base64',
            media_type: mediaType,
            data: body.image_base64,
          },
        },
        { type: 'text', text: '이 와인 라벨을 판독해줘.' },
      ],
    })
    const result = extractJson<ScanResult>(text)

    // DB 매칭: 영문명 겹침 — kind에 따라 wines/spirits 테이블
    let matchedWineId: string | null = null
    let matchedSpiritId: string | null = null
    if (result.found && result.name_en) {
      const needle = result.name_en.toLowerCase()
      const matches = (rows: { id: string; name_en: string }[] | null) =>
        (rows ?? []).find(
          (r) =>
            needle.includes(r.name_en.toLowerCase()) ||
            r.name_en.toLowerCase().includes(needle),
        )?.id ?? null
      if (result.kind === 'spirit') {
        const { data: spirits } = await sb.from('spirits').select('id, name_en')
        matchedSpiritId = matches(spirits as { id: string; name_en: string }[] | null)
      } else {
        const { data: wines } = await sb.from('wines').select('id, name_en')
        matchedWineId = matches(wines as { id: string; name_en: string }[] | null)
      }
    }

    return jsonResponse({
      ...result,
      matched_wine_id: matchedWineId,
      matched_spirit_id: matchedSpiritId,
    })
  } catch (e) {
    console.error(e)
    return jsonResponse(
      { error: '라벨을 읽지 못했어요. 라벨이 잘 보이게 다시 찍어주세요 📷' },
      502,
    )
  }
})
