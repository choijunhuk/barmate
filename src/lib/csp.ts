// 빌드 시 index.html에 넣는 Content-Security-Policy 생성기 (순수 함수 — Node/DOM API 미사용).
// 사용자의 AI 키가 브라우저에서 나가므로, 키가 허용된 AI 호스트로만 전송되게 connect-src를 좁힌다.
// default-src·img-src·style-src·font-src는 일부러 넣지 않는다(이미지·폰트·스타일 깨짐 방지).

export interface CspOptions {
  supabaseUrl?: string
  sentryDsn?: string
  /** 작은따옴표까지 포함한 `'sha256-…'` 문자열들 (그대로 삽입) */
  inlineScriptHashes: string[]
}

function parseUrl(value: string | undefined): URL | null {
  if (!value) return null
  try {
    return new URL(value)
  } catch {
    return null
  }
}

export function buildCsp({ supabaseUrl, sentryDsn, inlineScriptHashes }: CspOptions): string {
  const connect = ['https://generativelanguage.googleapis.com', 'https://api.anthropic.com', 'https://dapi.kakao.com']

  const supabase = parseUrl(supabaseUrl)
  const supabaseConnect: string[] = []
  if (supabase && supabase.protocol === 'https:') {
    supabaseConnect.push(supabase.origin, `wss://${supabase.host}`)
  }

  const sentry = parseUrl(sentryDsn)
  const sentryConnect: string[] = []
  if (sentry && sentry.protocol === 'https:') {
    sentryConnect.push(`https://${sentry.host}`)
  }

  return [
    ["script-src 'self'", ...inlineScriptHashes, 'https://dapi.kakao.com', 'https://t1.daumcdn.net', 'https://t1.kakaocdn.net'].join(' '),
    ["connect-src 'self'", ...supabaseConnect, ...connect, ...sentryConnect].join(' '),
    "object-src 'none'",
    "base-uri 'self'",
  ].join('; ')
}
