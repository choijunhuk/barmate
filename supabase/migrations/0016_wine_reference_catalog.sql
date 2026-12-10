-- 공개 참조 카탈로그에는 국내 가격과 주관적 맛 점수 자료가 없을 수 있다.
alter table wines
  alter column sweetness drop not null,
  alter column acidity drop not null,
  alter column body drop not null,
  alter column tannin drop not null,
  alter column avg_price_krw drop not null,
  alter column price_tier drop not null,
  alter column serving_temp_min drop not null,
  alter column serving_temp_max drop not null,
  alter column open_shelf_life_days drop not null,
  alter column glass_type drop not null;
