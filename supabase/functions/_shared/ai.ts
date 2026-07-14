// Edge Functions 공용: Anthropic 호출 + 일일 사용량 제한
// 키는 서버 시크릿으로만 존재: supabase secrets set ANTHROPIC_API_KEY=...
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'

export const DAILY_SCAN_LIMIT = 5
export const DAILY_CHAT_LIMIT = 10

export function serviceClient(): SupabaseClient {
  return createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  )
}

// Authorization 헤더의 유저 JWT 검증 → user id
export async function requireUser(req: Request): Promise<string | null> {
  const auth = req.headers.get('Authorization')
  if (!auth) return null
  const anon = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: auth } },
  })
  const { data } = await anon.auth.getUser()
  return data.user?.id ?? null
}

// true = 사용 가능(카운트 증가됨), false = 한도 초과.
// DB 함수에서 원자적으로 증가시켜 동시 요청 경쟁(TOCTOU)으로 한도를 넘길 수 없다.
export async function consumeQuota(
  sb: SupabaseClient,
  userId: string,
  kind: 'scan' | 'chat',
): Promise<boolean> {
  const limit = kind === 'scan' ? DAILY_SCAN_LIMIT : DAILY_CHAT_LIMIT
  const { data, error } = await sb.rpc('consume_ai_quota', {
    p_user_id: userId,
    p_kind: kind,
    p_limit: limit,
  })
  if (error) throw new Error(error.message)
  return data === true
}

// Claude 호출 없이 끝난 요청의 카운트 되돌림 (베스트 에포트 — 실패해도 요청은 성공 처리)
export async function refundQuota(
  sb: SupabaseClient,
  userId: string,
  kind: 'scan' | 'chat',
): Promise<void> {
  await sb.rpc('refund_ai_quota', { p_user_id: userId, p_kind: kind })
}

interface AnthropicContent {
  type: string
  [key: string]: unknown
}

export async function callClaude(options: {
  system: string
  content: AnthropicContent[]
  maxTokens?: number
}): Promise<string> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': Deno.env.get('ANTHROPIC_API_KEY')!,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: Deno.env.get('ANTHROPIC_MODEL') ?? 'claude-sonnet-5',
      max_tokens: options.maxTokens ?? 1024,
      system: options.system,
      messages: [{ role: 'user', content: options.content }],
    }),
  })
  if (!res.ok) throw new Error(`Anthropic API ${res.status}: ${await res.text()}`)
  const json = await res.json()
  return json.content?.[0]?.text ?? ''
}

// 응답에서 JSON 블록 추출 (모델이 코드펜스로 감싸도 견딤)
export function extractJson<T>(text: string): T {
  const match = text.match(/\{[\s\S]*\}/)
  if (!match) throw new Error('JSON 없음')
  return JSON.parse(match[0]) as T
}

export const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

export function corsPreflight(req: Request): Response | null {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  return null
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  })
}
