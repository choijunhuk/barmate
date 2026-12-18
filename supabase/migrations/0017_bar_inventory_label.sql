-- 같은 재료라도 브랜드가 다르면 따로 보유한다 (예: 조니워커 블랙·블루는 둘 다 블렌디드 스카치).
-- label = 병에 적힌 브랜드·제품명, 빈 문자열이면 재료만 등록한 병.
alter table user_bar_inventory add column label text not null default '';
alter table user_bar_inventory add constraint user_bar_inventory_label_len check (char_length(label) <= 80);
alter table user_bar_inventory drop constraint user_bar_inventory_user_id_ingredient_id_key;
alter table user_bar_inventory add constraint user_bar_inventory_user_ingredient_label_key
  unique (user_id, ingredient_id, label);
