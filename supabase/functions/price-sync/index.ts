// 시세 갱신 스케줄러 (P3). pg_cron 일 1회 트리거 또는 어드민 수동 실행.
// 활성 어댑터에서 시세를 모아 price_records에 반영하고, 파싱 실패/구조 변경은 어드민 알림 로그로.
// 조용히 잘못된 가격이 들어가는 게 최악 → 검증 실패 시 반영하지 않고 로그만 남긴다.
// 배포: supabase functions deploy price-sync
import { createClient } from 'npm:@supabase/supabase-js@2'
import type { PriceAdapter, PriceQuote } from './adapters/types.ts'
import { manualAdapter } from './adapters/manual.ts'
import { dailyshotAdapter } from './adapters/dailyshot.ts'
import { kcpiAdapter } from './adapters/kcpi.ts'

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
)

const ADAPTERS: PriceAdapter[] = [manualAdapter, dailyshotAdapter, kcpiAdapter]

// 시세 정합성 검증 — 음수/0/비현실적 값은 파싱 오류로 간주해 거부
function isSane(q: PriceQuote): boolean {
  return (
    Number.isFinite(q.price_krw) &&
    q.price_krw >= 1000 &&
    q.price_krw <= 5_000_000 &&
    Boolean(q.wine_id || q.spirit_id) &&
    Boolean(q.channel)
  )
}

async function adminAlert(adapter: string, message: string) {
  await supabase.from('sync_logs').insert({ adapter, level: 'error', message })
}

function authorized(req: Request): boolean {
  const secret = Deno.env.get('CRON_SECRET')
  return Boolean(secret) && req.headers.get('x-cron-secret') === secret
}

Deno.serve(async (req) => {
  if (!authorized(req)) return Response.json({ error: 'forbidden' }, { status: 403 })

  const today = new Date().toISOString().slice(0, 10)
  let applied = 0
  const report: Record<string, unknown>[] = []

  for (const adapter of ADAPTERS) {
    if (!adapter.enabled) {
      report.push({ adapter: adapter.name, status: 'disabled' })
      continue
    }
    try {
      const quotes = await adapter.fetchQuotes()
      const sane = quotes.filter(isSane)
      const rejected = quotes.length - sane.length
      // 구조 변경 감지: 큐에 데이터가 있는데 전부 검증 실패면 파서/소스 이상
      if (quotes.length > 0 && sane.length === 0) {
        await adminAlert(adapter.name, `전체 ${quotes.length}건 검증 실패 — 소스 구조 변경 의심`)
        report.push({ adapter: adapter.name, status: 'all_rejected', count: quotes.length })
        continue
      }
      // price_records에 오늘자로 반영 (트랜잭션 분리 — 유저 조회에 영향 없음)
      const rows = sane.map((q, i) => ({
        id: `sync-${adapter.name}-${today}-${i}`,
        wine_id: q.wine_id ?? null,
        spirit_id: q.spirit_id ?? null,
        channel: q.channel,
        price_krw: q.price_krw,
        recorded_at: today,
        is_sale: q.is_sale ?? false,
        note: `${adapter.name} 자동 갱신`,
      }))
      if (rows.length > 0) {
        const { error } = await supabase.from('price_records').upsert(rows, { onConflict: 'id' })
        if (error) throw error
        applied += rows.length
      }
      report.push({ adapter: adapter.name, status: 'ok', applied: rows.length, rejected })
    } catch (e) {
      await adminAlert(adapter.name, e instanceof Error ? e.message : String(e))
      report.push({ adapter: adapter.name, status: 'error' })
    }
  }

  // 반영 후 변동 감지 알림 파이프라인 트리거 (가격/입고 알림 + 특가 배너 갱신)
  for (const fn of ['price-alert-check', 'restock-check']) {
    try {
      await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/${fn}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
          'Content-Type': 'application/json',
        },
        body: '{}',
      })
    } catch {
      /* 알림 트리거 실패는 다음 주기에 재시도 */
    }
  }

  return Response.json({ applied, report })
})
