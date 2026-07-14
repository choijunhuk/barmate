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

// true = 사용 가능(카운트 증가됨), false = 한도 초과
export async function consumeQuota(
  sb: SupabaseClient,
  userId: string,
  kind: 'scan' | 'chat',
): Promise<boolean> {
  const col = kind === 'scan' ? 'scan_count' : 'chat_count'
  const limit = kind === 'scan' ? DAILY_SCAN_LIMIT : DAILY_CHAT_LIMIT
  const today = new Date().toISOString().slice(0, 10)

  const { data } = await sb
    .from('ai_usage')
    .select('scan_count, chat_count')
    .eq('user_id', userId)
    .eq('used_on', today)
    .maybeSingle()

  const current = (data?.[col] as number | undefined) ?? 0
  if (current >= limit) return false

  await sb.from('ai_usage').upsert(
    {
      user_id: userId,
      used_on: today,
      scan_count: kind === 'scan' ? current + 1 : (data?.scan_count ?? 0),
      chat_count: kind === 'chat' ? current + 1 : (data?.chat_count ?? 0),
    },
    { onConflict: 'user_id,used_on' },
  )
  return true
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
