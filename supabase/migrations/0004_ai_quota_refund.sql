-- 쿼터 환불: Claude 호출 없이 끝난 요청(빈 후보 등)의 카운트를 되돌린다.
-- consume→refund 순서로 fail-closed 유지 (요청 파라미터가 쿼터 차감을 우회할 수 없음)
create or replace function refund_ai_quota(
  p_user_id uuid,
  p_kind text  -- 'scan' | 'chat'
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_kind not in ('scan', 'chat') then
    raise exception 'invalid kind %', p_kind;
  end if;

  update ai_usage set
    scan_count = greatest(0, scan_count - case when p_kind = 'scan' then 1 else 0 end),
    chat_count = greatest(0, chat_count - case when p_kind = 'chat' then 1 else 0 end)
  where user_id = p_user_id and used_on = current_date;
end;
$$;

revoke execute on function refund_ai_quota(uuid, text) from public, anon, authenticated;
