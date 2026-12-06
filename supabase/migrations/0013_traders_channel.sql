-- 이마트 트레이더스 채널. 매대 스캔에서 "지금 매장"으로 고를 수 있게 한다.
-- 시드 가격은 넣지 않는다(확인하지 않은 가격을 만들지 않음) — 가격은 큐레이션으로만 들어온다.
alter type sales_channel add value if not exists 'traders';
