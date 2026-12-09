-- 소주·전통주: 전통주 카테고리, 병 용량, 일 단위 오픈 기한.
-- volume_ml: 그 상품 시세가 가리키는 병 용량(없으면 앱이 700ml로 본다 — 소주 360ml, 막걸리 750ml 등).
-- open_shelf_life_days: 막걸리·약주처럼 몇 주 안에 상하는 술만. 있으면 월 단위 대신 이것을 쓴다.
alter type spirit_category add value if not exists 'traditional';
alter table spirits add column if not exists volume_ml integer check (volume_ml between 100 and 3000);
alter table spirits add column if not exists open_shelf_life_days integer check (open_shelf_life_days between 1 and 60);
