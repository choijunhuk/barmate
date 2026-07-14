-- BarMate 확장: spirits/cocktails/재료/대체재/홈바/입고알림 + 기존 테이블 확장
-- 설계 결정(E0 승인): wines 유지 + spirits 신설, 공통 지점은 BeverageRef 유니온 + 통합 뷰

create type spirit_category as enum
  ('whisky', 'gin', 'rum', 'vodka', 'tequila', 'liqueur', 'brandy', 'soju_premium', 'other');
create type ingredient_type as enum
  ('spirit', 'liqueur', 'mixer', 'juice', 'syrup', 'garnish', 'bitters', 'other');
create type substitution_quality as enum ('perfect', 'good', 'emergency');
create type cocktail_technique as enum ('build', 'shake', 'stir', 'blend');
create type recipe_unit as enum ('ml', 'dash', 'piece', 'tsp', 'filled');
create type inventory_amount as enum ('full', 'half', 'low');

create table spirits (
  id text primary key,
  name_ko text not null,
  name_en text not null,
  category spirit_category not null,
  subcategory text not null default '',
  country text not null,
  region text not null default '',
  abv numeric(4,1) not null,
  avg_price_krw int not null,
  price_tier price_tier not null,
  flavor_notes text[] not null default '{}',
  peat_level int not null default 0 check (peat_level between 0 and 5),
  sweetness int not null check (sweetness between 1 and 5),
  beginner_friendly boolean not null default false,
  image_url text,
  description_ko text not null default '',
  recommended_serve text[] not null default '{}',
  open_shelf_life_months int not null, -- 와인(days)과 달리 월 단위
  price_note text not null default '가격은 대략적 시세이며 매장별 상이'
);

create table mixers_and_ingredients (
  id text primary key,
  name_ko text not null,
  name_en text not null,
  type ingredient_type not null,
  spirit_id text references spirits(id) on delete set null, -- 술인 경우 연결
  avg_price_krw int,
  shelf_life_after_open_days int,
  is_pantry_item boolean not null default false -- 설탕/소금처럼 기본 보유 가정
);

create table cocktails (
  id text primary key,
  name_ko text not null,
  name_en text not null,
  base_spirit_category spirit_category not null,
  difficulty int not null check (difficulty between 1 and 3),
  technique cocktail_technique not null,
  glass_type text not null default '',
  abv_estimate numeric(4,1) not null,
  sweetness int not null check (sweetness between 1 and 5),
  description_ko text not null default '',
  story_ko text not null default '', -- 한 줄 유래
  image_url text,
  is_classic boolean not null default false
);

create table cocktail_ingredients (
  cocktail_id text not null references cocktails(id) on delete cascade,
  ingredient_id text not null references mixers_and_ingredients(id) on delete cascade,
  amount numeric(6,1) not null,
  unit recipe_unit not null,
  is_optional boolean not null default false,
  sort_order int not null default 0,
  primary key (cocktail_id, ingredient_id)
);

create table ingredient_substitutions (
  original_id text not null references mixers_and_ingredients(id) on delete cascade,
  substitute_id text not null references mixers_and_ingredients(id) on delete cascade,
  quality substitution_quality not null,
  ratio_note text not null default '1:1',
  note_ko text not null default '',
  primary key (original_id, substitute_id),
  check (original_id <> substitute_id)
);

create table user_bar_inventory (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  ingredient_id text not null references mixers_and_ingredients(id) on delete cascade,
  opened_at date,
  amount_left inventory_amount not null default 'full',
  purchased_price_krw int,
  note text not null default '',
  unique (user_id, ingredient_id)
);

-- 입고 알림 (price_alerts 패턴 재활용 — 위스키는 가격보다 품절이 문제)
create table restock_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  spirit_id text not null references spirits(id) on delete cascade,
  channel sales_channel, -- null = 전체 채널
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index restock_alerts_active_idx on restock_alerts(spirit_id) where is_active;

-- ===== 기존 테이블 확장 (기존 데이터 무손실) =====

-- pairings: 음료 참조를 wine/spirit/cocktail 셋 중 하나로 확장
alter table pairings add column spirit_id text references spirits(id) on delete cascade;
alter table pairings add column cocktail_id text references cocktails(id) on delete cascade;
alter table pairings add column spirit_category spirit_category; -- category 매칭용
alter table pairings drop constraint pairings_check;
alter table pairings add constraint pairings_check check (
  (match_level = 'specific' and num_nonnulls(wine_id, spirit_id, cocktail_id) = 1) or
  (match_level = 'category' and num_nonnulls(wine_type, spirit_category) = 1)
);

-- cellar_entries: 마신 스피릿/칵테일도 기록
alter table cellar_entries add column spirit_id text references spirits(id) on delete set null;
alter table cellar_entries add column cocktail_id text references cocktails(id) on delete set null;

-- price_records: 스피릿 시세
alter table price_records alter column wine_id drop not null;
alter table price_records add column spirit_id text references spirits(id) on delete cascade;
alter table price_records add constraint price_records_ref_check
  check (num_nonnulls(wine_id, spirit_id) = 1);
create index price_records_spirit_idx on price_records(spirit_id, recorded_at desc)
  where spirit_id is not null;

-- store_inventory: 스피릿 재고 (PK 재구성 — 기존 (store_id, wine_id) 복합 PK로는 spirit 행 불가)
alter table store_inventory drop constraint store_inventory_pkey;
alter table store_inventory alter column wine_id drop not null;
alter table store_inventory add column spirit_id text references spirits(id) on delete cascade;
alter table store_inventory add constraint store_inventory_ref_check
  check (num_nonnulls(wine_id, spirit_id) = 1);
create unique index store_inventory_wine_uidx on store_inventory(store_id, wine_id)
  where wine_id is not null;
create unique index store_inventory_spirit_uidx on store_inventory(store_id, spirit_id)
  where spirit_id is not null;

-- ===== 통합 검색 뷰 (장기 확장 지점 — 주종 추가 시 UNION 팔만 늘림) =====
-- security_invoker: 뷰가 하위 테이블 RLS를 우회하지 않도록 (유저 테이블 팔 추가 대비 방어)
create view beverages with (security_invoker = true) as
  select id, 'wine' as kind, name_ko, name_en, type::text as category,
         avg_price_krw, price_tier, beginner_friendly, description_ko, image_url
    from wines
  union all
  select id, 'spirit' as kind, name_ko, name_en, category::text,
         avg_price_krw, price_tier, beginner_friendly, description_ko, image_url
    from spirits
  union all
  select id, 'cocktail' as kind, name_ko, name_en, base_spirit_category::text,
         null::int, null::price_tier, (difficulty = 1), description_ko, image_url
    from cocktails;

-- ===== RLS =====
alter table spirits enable row level security;
alter table mixers_and_ingredients enable row level security;
alter table cocktails enable row level security;
alter table cocktail_ingredients enable row level security;
alter table ingredient_substitutions enable row level security;
alter table user_bar_inventory enable row level security;
alter table restock_alerts enable row level security;

-- 공개 카탈로그: 읽기 전용 (쓰기 정책 없음 = service_role만)
create policy "spirits read" on spirits for select using (true);
create policy "ingredients read" on mixers_and_ingredients for select using (true);
create policy "cocktails read" on cocktails for select using (true);
create policy "cocktail ingredients read" on cocktail_ingredients for select using (true);
create policy "substitutions read" on ingredient_substitutions for select using (true);

-- 유저 데이터: 본인만
create policy "own bar inventory" on user_bar_inventory
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own restock alerts" on restock_alerts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
