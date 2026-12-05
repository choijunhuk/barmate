import { describe, it, expect } from 'vitest'
import { buildCsp } from './csp'

describe('buildCsp', () => {
  it('정확한 origin만 허용 목록에 넣는다', () => {
    const csp = buildCsp({
      supabaseUrl: 'https://abcd.supabase.co',
      sentryDsn: 'https://pub@o123.ingest.sentry.io/456',
      inlineScriptHashes: ["'sha256-XYZ'"],
    })
    expect(csp).toContain("script-src 'self' 'sha256-XYZ' https://dapi.kakao.com https://t1.daumcdn.net")
    expect(csp).toContain('https://t1.daumcdn.net https://t1.kakaocdn.net')
    expect(csp).toContain(
      "connect-src 'self' https://abcd.supabase.co wss://abcd.supabase.co https://generativelanguage.googleapis.com https://api.anthropic.com https://dapi.kakao.com https://o123.ingest.sentry.io",
    )
    expect(csp).toContain("object-src 'none'")
    expect(csp).toContain("base-uri 'self'")
    expect(csp).not.toContain('*')
    expect(csp).not.toMatch(/default-src|img-src|style-src|font-src/)
  })

  it('환경변수가 없거나 잘못되면 그 항목만 빠진다', () => {
    const csp = buildCsp({ supabaseUrl: 'not a url', inlineScriptHashes: [] })
    expect(csp).not.toMatch(/supabase|sentry/)
    expect(csp).toContain('https://generativelanguage.googleapis.com')
  })
})
