-- 음료 이미지 (P2 tier-1: 오픈 라이선스 자동 수집). 출처·라이선스·저작자 필수 보관.
create type image_source as enum ('wikimedia', 'openfoodfacts', 'user_upload', 'illustration');
create type image_status as enum ('active', 'pending', 'rejected');

create table beverage_images (
  id uuid primary key default gen_random_uuid(),
  -- wines/spirits/cocktails 중 하나를 참조 (BeverageRef 유니온과 정합)
  wine_id text references wines(id) on delete cascade,
  spirit_id text references spirits(id) on delete cascade,
  cocktail_id text references cocktails(id) on delete cascade,
  source image_source not null,
  url text not null,
  thumb_url text,
  -- 라이선스 메타 — 출처 표기 의무. 오픈 라이선스가 아니면 저장 금지(수집 로직에서 필터)
  license text not null, -- 예: 'CC BY-SA 4.0', 'CC0'
  license_url text,
  author text,
  source_page_url text, -- 원본 페이지(출처 표기용)
  status image_status not null default 'active',
  submitted_by uuid references auth.users(id) on delete set null, -- 크라우드소싱 제보자
  created_at timestamptz not null default now(),
  check (num_nonnulls(wine_id, spirit_id, cocktail_id) = 1)
);
create index beverage_images_wine_idx on beverage_images(wine_id) where wine_id is not null and status = 'active';
create index beverage_images_spirit_idx on beverage_images(spirit_id) where spirit_id is not null and status = 'active';
create index beverage_images_pending_idx on beverage_images(status) where status = 'pending';

alter table beverage_images enable row level security;
-- 공개: active 이미지만 읽기
create policy "active images read" on beverage_images
  for select using (status = 'active');
-- 크라우드소싱 제보: 로그인 유저가 pending으로만 생성, 본인 것 조회
create policy "own submissions insert" on beverage_images
  for insert with check (
    auth.uid() = submitted_by and source = 'user_upload' and status = 'pending'
  );
create policy "own submissions read" on beverage_images
  for select using (auth.uid() = submitted_by);
-- 승인(pending→active)은 어드민(service_role) Edge Function에서만

-- 관리자 역할 (P3 /admin에서 사용)
create table admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table admin_users enable row level security;
create policy "admins read self" on admin_users for select using (auth.uid() = user_id);
