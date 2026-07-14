-- 입고 알림 발송 이력 (alert_notifications는 price_alerts FK라 재사용 불가)
create table restock_notifications (
  alert_id uuid not null references restock_alerts(id) on delete cascade,
  notified_at timestamptz not null default now(),
  primary key (alert_id, notified_at)
);

alter table restock_notifications enable row level security;
create policy "own restock notifications" on restock_notifications
  for select using (
    exists (
      select 1 from restock_alerts a
      where a.id = alert_id and a.user_id = auth.uid()
    )
  );

-- pg_cron 스케줄 (0002와 동일 패턴 — 배포 시 치환):
-- select cron.schedule('restock-check-daily', '30 1 * * *',  -- UTC 01:30 = KST 10:30
--   $$ select net.http_post(
--     url := 'https://<PROJECT_REF>.supabase.co/functions/v1/restock-check',
--     headers := jsonb_build_object('Authorization', 'Bearer ' || current_setting('app.settings.service_role_key'), 'Content-Type', 'application/json'),
--     body := '{}'::jsonb ); $$);
