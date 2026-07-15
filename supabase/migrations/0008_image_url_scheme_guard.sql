-- 방어 심층화: beverage_images의 URL 필드는 http(s)만 허용 (javascript:/data: 스킴 저장 차단).
-- 크라우드소싱(user_upload) 등 신뢰 불가 입력이 저장형 XSS로 이어지지 않도록 DB 레벨에서 강제.
alter table beverage_images
  add constraint beverage_images_url_scheme check (
    url ~ '^https?://' and
    (source_page_url is null or source_page_url ~ '^https?://') and
    (license_url is null or license_url ~ '^https?://') and
    (thumb_url is null or thumb_url ~ '^https?://')
  );
