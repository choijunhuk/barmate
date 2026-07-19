-- 어드민 이미지 검수 정책 (P?: AdminPage 검수 큐)
-- 기존 0007 정책은 active 읽기 + 본인 제출만 허용 → 어드민이 pending을 못 읽고
-- status 변경도 RLS에 걸려 0행 업데이트(무음 실패)가 된다. 어드민 전용 정책 추가.

create policy "admin images read" on beverage_images
  for select using (exists (select 1 from admin_users a where a.user_id = auth.uid()));

create policy "admin images update" on beverage_images
  for update using (exists (select 1 from admin_users a where a.user_id = auth.uid()))
  with check (exists (select 1 from admin_users a where a.user_id = auth.uid()));
