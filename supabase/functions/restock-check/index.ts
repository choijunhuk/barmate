// 입고 알림 체크 (pg_cron → 이 함수 호출) — price-alert-check 패턴 재활용
// 활성 restock_alerts 대상 스피릿이 매장에 in_stock=true로 나타나면 웹 푸시.
// 배포: supabase functions deploy restock-check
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
    .from('restock_alerts')
    .select('id, user_id, spirit_id, channel, spirits(name_ko)')
    .eq('is_active', true)
  if (error) return new Response(error.message, { status: 500 })

  let notified = 0
  for (const alert of alerts ?? []) {
    // 최근 3일 내 확인된 재고 중 in_stock=true 매장 찾기 (채널 필터 옵션)
    let query = supabase
      .from('store_inventory')
      .select('store_id, in_stock, last_checked, stores(name, channel)')
      .eq('spirit_id', alert.spirit_id)
      .eq('in_stock', true)
      .gte('last_checked', new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 10))
    const { data: stock } = await query
    const matches = (stock ?? []).filter((s) => {
      const store = (s as unknown as { stores: { channel: string } | null }).stores
      return !alert.channel || store?.channel === alert.channel
    })
    if (matches.length === 0) continue

    // 최근 7일 내 이미 알림 보냈으면 스킵 (재고는 며칠 유지되므로 가격보다 긴 쿨다운)
    const { data: recent } = await supabase
      .from('restock_notifications')
      .select('notified_at')
      .eq('alert_id', alert.id)
      .gte('notified_at', new Date(Date.now() - 7 * 86400000).toISOString())
      .limit(1)
    if (recent && recent.length > 0) continue

    const { data: subs } = await supabase
      .from('push_subscriptions')
      .select('endpoint, keys')
      .eq('user_id', alert.user_id)

    const spiritName =
      (alert as unknown as { spirits: { name_ko: string } | null }).spirits?.name_ko ?? '찜한 스피릿'
    const firstStore = (matches[0] as unknown as { stores: { name: string } | null }).stores
    const payload = JSON.stringify({
      title: `🥃 ${spiritName} 입고!`,
      body: `${firstStore?.name ?? '매장'}${matches.length > 1 ? ` 외 ${matches.length - 1}곳` : ''}에 재고가 확인됐어요`,
      url: `/spirit/${alert.spirit_id}`,
    })

    for (const sub of subs ?? []) {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: sub.keys as { p256dh: string; auth: string } },
          payload,
        )
      } catch {
        await supabase
          .from('push_subscriptions')
          .delete()
          .eq('endpoint', sub.endpoint)
          .eq('user_id', alert.user_id)
      }
    }

    await supabase.from('restock_notifications').insert({ alert_id: alert.id })
    notified++
  }

  return Response.json({ checked: alerts?.length ?? 0, notified })
})
