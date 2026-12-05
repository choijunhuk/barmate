-- 셀러 기록에 마신 바(Kakao 장소 스냅샷)를 붙인다. 저장하는 좌표는 사용자 위치가 아니라 바의 위치다.
alter table cellar_entries add column place jsonb;

-- 형태 검사. CHECK는 결과가 NULL이면 통과하므로, 키 누락으로 생긴 NULL을 coalesce로 실패로 바꾼다.
-- place_url 스킴 제한은 0008_image_url_scheme_guard와 같은 취지(저장형 XSS 방지).
alter table cellar_entries
  add constraint cellar_entries_place_shape check (
    place is null or coalesce(
      jsonb_typeof(place) = 'object'
      and jsonb_typeof(place->'kakao_id') = 'string' and length(place->>'kakao_id') > 0
      and jsonb_typeof(place->'name') = 'string' and length(place->>'name') > 0
      and jsonb_typeof(place->'lat') = 'number'
      and jsonb_typeof(place->'lng') = 'number'
      and place->>'kind' in ('wine', 'cocktail', 'whisky')
      and place->>'place_url' ~ '^https?://place\.map\.kakao\.com/',
      false
    )
  );
