// 가격 알림 주기 체크 (pg_cron → 이 함수 호출)
// 활성 알림별 최신 최저가가 목표가 이하면 웹 푸시 발송.
// 배포: supabase functions deploy price-alert-check
// 시크릿: supabase secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=mailto:...
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3'

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
)

webpush.setVapidDetails(
  Deno.env.get('VAPID_SUBJECT') ?? 'mailto:admin@winemate.app',
  Deno.env.get('VAPID_PUBLIC_KEY') ?? '',
  Deno.env.get('VAPID_PRIVATE_KEY') ?? '',
)

Deno.serve(async () => {
  const { data: alerts, error } = await supabase
    .from('price_alerts')
    .select('id, user_id, wine_id, target_price_krw, wines(name_ko)')
    .eq('is_active', true)
  if (error) return new Response(error.message, { status: 500 })

  let notified = 0
  for (const alert of alerts ?? []) {
    // 채널 무관 최신 7일 내 최저가
    const { data: prices } = await supabase
      .from('price_records')
      .select('price_krw, channel, recorded_at')
      .eq('wine_id', alert.wine_id)
      .order('recorded_at', { ascending: false })
      .limit(30)
    const lowest = (prices ?? []).reduce(
      (min, p) => (p.price_krw < min ? p.price_krw : min),
      Infinity,
    )
    if (!isFinite(lowest) || lowest > alert.target_price_krw) continue

    // 최근 3일 내 이미 알림 보냈으면 스킵
    const { data: recent } = await supabase
      .from('alert_notifications')
      .select('notified_at')
      .eq('alert_id', alert.id)
      .gte('notified_at', new Date(Date.now() - 3 * 86400000).toISOString())
      .limit(1)
    if (recent && recent.length > 0) continue

    const { data: subs } = await supabase
      .from('push_subscriptions')
      .select('endpoint, keys')
      .eq('user_id', alert.user_id)

    const wineName =
      (alert as unknown as { wines: { name_ko: string } | null }).wines?.name_ko ?? '찜한 와인'
    const payload = JSON.stringify({
      title: `🍷 ${wineName} 가격 하락!`,
      body: `목표가 ${alert.target_price_krw.toLocaleString()}원 도달 — 현재 최저 ${lowest.toLocaleString()}원`,
      url: `/wine/${alert.wine_id}`,
    })

    for (const sub of subs ?? []) {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: sub.keys as { p256dh: string; auth: string } },
          payload,
        )
      } catch {
        // 만료된 구독 정리
        await supabase
          .from('push_subscriptions')
          .delete()
          .eq('endpoint', sub.endpoint)
          .eq('user_id', alert.user_id)
      }
    }

    await supabase
      .from('alert_notifications')
      .insert({ alert_id: alert.id, price_krw: lowest })
    notified++
  }

  return Response.json({ checked: alerts?.length ?? 0, notified })
})
