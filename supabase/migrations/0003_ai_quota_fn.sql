-- AI 일일 사용량 원자적 소비 (TOCTOU 경쟁 방지)
-- 반환: true = 사용 허가(카운트 증가됨), false = 한도 초과
create or replace function consume_ai_quota(
  p_user_id uuid,
  p_kind text,     -- 'scan' | 'chat'
  p_limit int
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  updated int;
begin
  if p_kind not in ('scan', 'chat') then
    raise exception 'invalid kind %', p_kind;
  end if;

  insert into ai_usage (user_id, used_on, scan_count, chat_count)
  values (
    p_user_id,
    current_date,
    case when p_kind = 'scan' then 1 else 0 end,
    case when p_kind = 'chat' then 1 else 0 end
  )
  on conflict (user_id, used_on) do update set
    scan_count = ai_usage.scan_count + case when p_kind = 'scan' then 1 else 0 end,
    chat_count = ai_usage.chat_count + case when p_kind = 'chat' then 1 else 0 end
  where (p_kind = 'scan' and ai_usage.scan_count < p_limit)
     or (p_kind = 'chat' and ai_usage.chat_count < p_limit);

  get diagnostics updated = row_count;
  return updated > 0;
end;
$$;

-- service_role만 호출 (Edge Function 경유)
revoke execute on function consume_ai_quota(uuid, text, int) from public, anon, authenticated;
