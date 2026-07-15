-- 사용 분석 (P4) — 프라이버시 존중. 개인 식별 최소화(익명 기기 ID만), 보관 90일.
create table analytics_events (
  id bigint generated always as identity primary key,
  anon_id text not null, -- 기기 로컬 익명 ID (auth.users와 연결 안 함)
  event text not null,
  props jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index analytics_events_time_idx on analytics_events(created_at);
create index analytics_events_event_idx on analytics_events(event, created_at);

alter table analytics_events enable row level security;
-- 익명 이벤트 삽입은 누구나(로그인 불필요), 조회는 어드민만
create policy "anon insert events" on analytics_events
  for insert with check (true);
create policy "admin read events" on analytics_events
  for select using (exists (select 1 from admin_users a where a.user_id = auth.uid()));

-- 90일 보관: pg_cron 일 1회 정리 (배포 시 활성화)
-- select cron.schedule('analytics-retention', '0 3 * * *',
--   $$ delete from analytics_events where created_at < now() - interval '90 days'; $$);
