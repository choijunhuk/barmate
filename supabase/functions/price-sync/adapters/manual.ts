import type { PriceAdapter, PriceQuote } from './types.ts'
import { createClient } from 'npm:@supabase/supabase-js@2'

// ✅ 활성 — 어드민이 수동 입력한 시세 큐(price_quote_queue)를 반영.
// 합법성: 사람이 매장 방문/공식 앱에서 확인해 직접 입력한 데이터 → 크롤링 아님, 저작권 이슈 없음.
// 이것이 초기 유일한 활성 소스다(SOURCES.md 참고).
export const manualAdapter: PriceAdapter = {
  name: 'manual-curation',
  enabled: true,
  legalBasis: '어드민 수동 입력(매장 방문/공식 앱 확인). 자동 수집 아님.',
  async fetchQuotes(): Promise<PriceQuote[]> {
    const sb = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    )
    // 아직 반영 안 된 수동 입력 시세를 큐에서 읽어옴
    const { data } = await sb
      .from('price_quote_queue')
      .select('wine_id, spirit_id, channel, price_krw, is_sale')
      .eq('applied', false)
      .limit(500)
    return (data ?? []) as PriceQuote[]
  },
}
