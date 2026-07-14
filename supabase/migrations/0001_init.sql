-- WineMate 초기 스키마 + RLS
-- 공개 카탈로그(wines/pairings/stores/prices)는 전체 읽기, 쓰기는 service_role만.
-- 유저 데이터(profiles/cellar/alerts)는 본인만 접근.

create type wine_type as enum ('red', 'white', 'sparkling', 'dessert', 'rose');
create type price_tier as enum ('budget', 'mid', 'premium', 'luxury');
create type glass_type as enum ('bordeaux', 'burgundy', 'flute', 'white', 'dessert');
create type sales_channel as enum ('emart', 'costco', 'dailyshot', 'winenara', 'cu', 'gs25', 'lotte', 'other');
create type match_level as enum ('category', 'specific');

create table wines (
  id text primary key,
  name_ko text not null,
  name_en text not null,
  type wine_type not null,
  grape_varieties text[] not null default '{}',
  country text not null,
  region text not null default '',
  vintage_note text not null default '',
  sweetness int not null check (sweetness between 1 and 5),
  acidity int not null check (acidity between 1 and 5),
  body int not null check (body between 1 and 5),
  tannin int not null check (tannin between 1 and 5),
  abv numeric(4,1) not null,
  avg_price_krw int not null,
  price_tier price_tier not null,
  description_ko text not null default '',
  beginner_friendly boolean not null default false,
  image_url text,
  serving_temp_min int not null,
  serving_temp_max int not null,
  open_shelf_life_days int not null,
  glass_type glass_type not null,
  price_note text not null default '가격은 대략적 시세이며 매장별 상이'
);

create table price_records (
  id text primary key,
  wine_id text not null references wines(id) on delete cascade,
  channel sales_channel not null,
  price_krw int not null,
  recorded_at date not null,
  is_sale boolean not null default false,
  note text not null default ''
);
create index price_records_wine_idx on price_records(wine_id, recorded_at desc);

create table stores (
  id text primary key,
  name text not null,
  channel sales_channel not null,
  address text not null,
  lat double precision not null,
  lng double precision not null,
  phone text not null default '',
  smart_order_available boolean not null default false,
  opening_hours jsonb not null default '{}'
);

create table store_inventory (
  store_id text not null references stores(id) on delete cascade,
  wine_id text not null references wines(id) on delete cascade,
  in_stock boolean not null default true,
  last_checked date not null,
  primary key (store_id, wine_id)
);

create table pairings (
  id text primary key,
  food_name_ko text not null,
  food_category text not null check (food_category in ('한식','치킨','피자','중식','일식','양식','디저트','안주')),
  match_level match_level not null,
  wine_type wine_type,
  wine_id text references wines(id) on delete cascade,
  match_score int not null check (match_score between 1 and 5),
  reason_ko text not null,
  -- specific이면 wine_id 필수, category면 wine_type 필수
  check (
    (match_level = 'specific' and wine_id is not null) or
    (match_level = 'category' and wine_type is not null)
  )
);
create index pairings_food_idx on pairings(food_name_ko);

create table user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  taste_sweetness int not null check (taste_sweetness between 1 and 5),
  taste_acidity int not null check (taste_acidity between 1 and 5),
  taste_body int not null check (taste_body between 1 and 5),
  taste_adventure int not null check (taste_adventure between 1 and 5),
  budget_default int not null default 30000,
  onboarding_completed boolean not null default false
);

create table cellar_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  wine_id text references wines(id) on delete set null,
  custom_wine_name text,
  rating int not null check (rating between 1 and 5),
  one_liner text not null default '',
  photo_url text,
  drank_at date not null,
  opened_at date,
  tags text[] not null default '{}'
);
create index cellar_entries_user_idx on cellar_entries(user_id, drank_at desc);

create table price_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  wine_id text not null references wines(id) on delete cascade,
  target_price_krw int not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index price_alerts_active_idx on price_alerts(wine_id) where is_active;

-- AI 기능 일일 사용량 (Phase 7 rate limit)
create table ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  used_on date not null default current_date,
  scan_count int not null default 0,
  chat_count int not null default 0,
  primary key (user_id, used_on)
);

-- ===== RLS =====
alter table wines enable row level security;
alter table price_records enable row level security;
alter table stores enable row level security;
alter table store_inventory enable row level security;
alter table pairings enable row level security;
alter table user_profiles enable row level security;
alter table cellar_entries enable row level security;
alter table price_alerts enable row level security;
alter table ai_usage enable row level security;

-- 공개 카탈로그: 누구나 읽기 (비로그인 포함), 쓰기는 service_role(정책 없음 = 차단)
create policy "wines read" on wines for select using (true);
create policy "prices read" on price_records for select using (true);
create policy "stores read" on stores for select using (true);
create policy "inventory read" on store_inventory for select using (true);
create policy "pairings read" on pairings for select using (true);

-- 유저 데이터: 본인만
create policy "own profile" on user_profiles
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own cellar" on cellar_entries
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own alerts" on price_alerts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own ai_usage" on ai_usage
  for select using (auth.uid() = user_id);
-- ai_usage 증가는 Edge Function(service_role)에서만 수행

-- 셀러 사진 버킷 (5MB 제한은 클라이언트 + 버킷 설정 양쪽)
insert into storage.buckets (id, name, public, file_size_limit)
values ('cellar-photos', 'cellar-photos', true, 5242880)
on conflict (id) do nothing;

create policy "cellar photos read" on storage.objects
  for select using (bucket_id = 'cellar-photos');
create policy "cellar photos own write" on storage.objects
  for insert with check (
    bucket_id = 'cellar-photos' and auth.uid()::text = (storage.foldername(name))[1]
  );
create policy "cellar photos own delete" on storage.objects
  for delete using (
    bucket_id = 'cellar-photos' and auth.uid()::text = (storage.foldername(name))[1]
  );
