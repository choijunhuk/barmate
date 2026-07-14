-- 가격 알림 주기 체크: pg_cron이 매일 오전 10시(KST) Edge Function 호출
-- 웹 푸시 구독 저장 테이블 + 알림 이력

create table push_subscriptions (
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null,
  keys jsonb not null, -- {p256dh, auth}
  created_at timestamptz not null default now(),
  primary key (user_id, endpoint)
);

alter table push_subscriptions enable row level security;
create policy "own push subs" on push_subscriptions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 중복 알림 방지 이력
create table alert_notifications (
  alert_id uuid not null references price_alerts(id) on delete cascade,
  notified_at timestamptz not null default now(),
  price_krw int not null,
  primary key (alert_id, notified_at)
);
alter table alert_notifications enable row level security;
-- 조회는 본인 알림 것만
create policy "own alert notifications" on alert_notifications
  for select using (
    exists (
      select 1 from price_alerts a
      where a.id = alert_id and a.user_id = auth.uid()
    )
  );

-- pg_cron 스케줄 (Supabase 대시보드에서 pg_cron + pg_net 확장 활성화 후 실행)
-- <PROJECT_REF>와 서비스 키는 배포 시 치환:
--
-- select cron.schedule(
--   'price-alert-check-daily',
--   '0 1 * * *',  -- UTC 01:00 = KST 10:00
--   $$
--   select net.http_post(
--     url := 'https://<PROJECT_REF>.supabase.co/functions/v1/price-alert-check',
--     headers := jsonb_build_object(
--       'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key'),
--       'Content-Type', 'application/json'
--     ),
--     body := '{}'::jsonb
--   );
--   $$
-- );
