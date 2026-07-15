-- P3 시세 자동화: 수동 큐레이션 큐 + 동기화 로그 + 특가 배너
create table price_quote_queue (
  id uuid primary key default gen_random_uuid(),
  wine_id text references wines(id) on delete cascade,
  spirit_id text references spirits(id) on delete cascade,
  channel sales_channel not null,
  price_krw int not null check (price_krw between 1000 and 5000000),
  is_sale boolean not null default false,
  applied boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check (num_nonnulls(wine_id, spirit_id) = 1)
);

create table sync_logs (
  id uuid primary key default gen_random_uuid(),
  adapter text not null,
  level text not null default 'info' check (level in ('info', 'warn', 'error')),
  message text not null,
  created_at timestamptz not null default now()
);
create index sync_logs_recent_idx on sync_logs(created_at desc);

-- 자동 게시되는 특가(급락) — price-sync가 갱신, 홈 배너가 읽음
create table active_deals (
  wine_id text primary key references wines(id) on delete cascade,
  current_lowest int not null,
  week_avg int not null,
  drop_pct int not null,
  posted_at timestamptz not null default now()
);

alter table price_quote_queue enable row level security;
alter table sync_logs enable row level security;
alter table active_deals enable row level security;

-- 특가는 공개 읽기
create policy "deals read" on active_deals for select using (true);

-- 어드민 전용: 시세 큐 입력/조회, 로그 조회
create policy "admin queue all" on price_quote_queue
  for all using (exists (select 1 from admin_users a where a.user_id = auth.uid()))
  with check (exists (select 1 from admin_users a where a.user_id = auth.uid()));
create policy "admin logs read" on sync_logs
  for select using (exists (select 1 from admin_users a where a.user_id = auth.uid()));

-- pg_cron: 매일 UTC 00:00(KST 09:00) price-sync 트리거 (배포 시 <PROJECT_REF>/CRON_SECRET 치환)
-- select cron.schedule('price-sync-daily', '0 0 * * *',
--   $$ select net.http_post(
--     url := 'https://<PROJECT_REF>.supabase.co/functions/v1/price-sync',
--     headers := jsonb_build_object('x-cron-secret', current_setting('app.settings.cron_secret'), 'Content-Type','application/json'),
--     body := '{}'::jsonb ); $$);
