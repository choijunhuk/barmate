alter type cocktail_technique add value 'muddle';
alter type cocktail_technique add value 'layer';
alter type recipe_unit add value 'barspoon';
alter type recipe_unit add value 'g';
alter type recipe_unit add value 'sprig';
alter type recipe_unit add value 'leaf';
alter type recipe_unit add value 'slice';
alter type recipe_unit add value 'drop';

alter table cocktails
  alter column sweetness drop not null,
  add column source_url text check (source_url ~ '^https://'),
  add column steps_ko text[] not null default '{}';

alter table spirits
  alter column avg_price_krw drop not null,
  alter column price_tier drop not null,
  alter column peat_level drop not null,
  alter column sweetness drop not null,
  alter column open_shelf_life_months drop not null,
  add column source_url text check (source_url ~ '^https://');

-- PostgREST upsert는 부분 인덱스의 조건식을 전달할 수 없다.
create unique index store_inventory_wine_seed_uidx on store_inventory(store_id, wine_id);
create unique index store_inventory_spirit_seed_uidx on store_inventory(store_id, spirit_id);
drop index store_inventory_wine_uidx;
drop index store_inventory_spirit_uidx;
