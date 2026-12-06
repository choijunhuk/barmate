# RLS · 보안 재점검 (P4)

전 테이블 RLS 상태 재확인. 원칙: 공개 카탈로그는 읽기 전용, 유저 데이터는 본인만, 어드민 데이터는 admin_users 게이트.

## 테이블별 RLS

| 테이블 | 정책 | 마이그레이션 |
|---|---|---|
| wines / price_records / stores / store_inventory / pairings | SELECT `true`, 쓰기 정책 없음(service_role만) | 0001 |
| spirits / mixers_and_ingredients / cocktails / cocktail_ingredients / ingredient_substitutions | SELECT `true`, 쓰기 없음 | 0005 |
| user_profiles / cellar_entries / price_alerts | `auth.uid() = user_id` (all) | 0001 |
| user_bar_inventory / restock_alerts | `auth.uid() = user_id` (all) | 0005 |
| ai_usage (레거시 — 서버 AI 제거로 미사용) | SELECT 본인, 증가는 service_role(consume_ai_quota) | 0001/0003 |
| beverage_images | active만 공개, user_upload는 본인 pending, URL http(s) CHECK | 0007/0008 |
| admin_users | 본인 조회만 | 0007 |
| price_quote_queue / sync_logs | admin_users 게이트 | 0009 |
| active_deals | 공개 읽기 | 0009 |
| analytics_events | 익명 INSERT, 조회 admin만 | 0010 |
| push_subscriptions / alert_notifications / restock_notifications | 본인만 | 0002/0006 |

## AI 키 처리 (사용자 키 BYOK)

- 서버 AI 호출 없음 — 사용자 본인의 Gemini/Claude 키를 브라우저가 제공사로 직접 전송.
- 키는 사용자 기기에만 저장(기억하기 on: localStorage, off: sessionStorage). BarMate 서버로 보내지 않음.
- 키는 요청 헤더로만 전송 (Gemini `x-goog-api-key`, Claude `x-api-key`). URL·쿼리스트링·analytics·Sentry·`console.*`에 포함하지 않음.
- CSP(빌드 시 `<meta>`): `connect-src`를 정확한 origin 목록으로 제한. 단 음료 이미지 출처가 다양해 `img-src`는 열려 있어 이미지 요청을 통한 유출 여지가 남음 → **부분 방어**. 1차 방어는 XSS 싱크를 만들지 않는 것(`dangerouslySetInnerHTML`/`innerHTML` 금지).
- 사용 한도·과금은 제공사 측. 기존 `ai_usage`/`consume_ai_quota`는 레거시(마이그레이션 이력으로만 유지).
- 알려진 한계: CSP 적용 상태의 Kakao 지도는 Kakao 키가 없어 수동 확인 못 함. WebKit E2E는 CI에서만 실행.

## 서버 함수 인가

- image-sync/price-sync: admin_users 또는 CRON_SECRET 인가(403).

## 백업

- Supabase 자동 일일 백업(프로젝트 설정에서 활성 확인 — 유료 플랜). PITR 권장.
- 마이그레이션은 `supabase/migrations/`로 버전 관리 → 스키마 재현 가능.

## 잔여 점검(배포 시)

- [ ] Supabase 대시보드에서 일일 백업 on 확인
- [ ] service_role 키는 Edge Function 시크릿에만, 클라이언트 노출 0(grep 통과)
- [ ] CRON_SECRET / VAPID 시크릿 설정
