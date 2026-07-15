# RLS · 보안 재점검 (P4)

전 테이블 RLS 상태 재확인. 원칙: 공개 카탈로그는 읽기 전용, 유저 데이터는 본인만, 어드민 데이터는 admin_users 게이트.

## 테이블별 RLS

| 테이블 | 정책 | 마이그레이션 |
|---|---|---|
| wines / price_records / stores / store_inventory / pairings | SELECT `true`, 쓰기 정책 없음(service_role만) | 0001 |
| spirits / mixers_and_ingredients / cocktails / cocktail_ingredients / ingredient_substitutions | SELECT `true`, 쓰기 없음 | 0005 |
| user_profiles / cellar_entries / price_alerts | `auth.uid() = user_id` (all) | 0001 |
| user_bar_inventory / restock_alerts | `auth.uid() = user_id` (all) | 0005 |
| ai_usage | SELECT 본인, 증가는 service_role(consume_ai_quota) | 0001/0003 |
| beverage_images | active만 공개, user_upload는 본인 pending, URL http(s) CHECK | 0007/0008 |
| admin_users | 본인 조회만 | 0007 |
| price_quote_queue / sync_logs | admin_users 게이트 | 0009 |
| active_deals | 공개 읽기 | 0009 |
| analytics_events | 익명 INSERT, 조회 admin만 | 0010 |
| push_subscriptions / alert_notifications / restock_notifications | 본인만 | 0002/0006 |

## API rate limiting (AI 남용 방지)

- 스캔 5회/일, 챗 10회/일 — `consume_ai_quota` DB 함수로 **원자적** 차감(TOCTOU 방지, 0003).
- 입력 검증이 쿼터 차감 앞에서 fail-closed. 이미지 4MB 캡 + MIME 허용목록.
- image-sync/price-sync: admin_users 또는 CRON_SECRET 인가(403).

## 백업

- Supabase 자동 일일 백업(프로젝트 설정에서 활성 확인 — 유료 플랜). PITR 권장.
- 마이그레이션은 `supabase/migrations/`로 버전 관리 → 스키마 재현 가능.

## 잔여 점검(배포 시)

- [ ] Supabase 대시보드에서 일일 백업 on 확인
- [ ] service_role 키는 Edge Function 시크릿에만, 클라이언트 노출 0(grep 통과)
- [ ] CRON_SECRET / VAPID / ANTHROPIC_API_KEY 시크릿 설정
