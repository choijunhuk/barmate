# 런칭 체크리스트

## 자동 검증 (CI + 스크립트)

- [x] `npm run test` — 단위/통합 107 통과
- [x] `npm run e2e` — Playwright 스모크 5 (게이트→온보딩→추천 / 홈바→칵테일 / 스피릿 / 페어링 / 다크모드)
- [x] `npm run verify:seed` — 시드 분포/FK 게이트
- [x] `npm run budget` — 초기 로드 gzip ≤ 250KB (현재 107KB)
- [x] `npm run coverage:images` — 이미지 출처 표기 누락 0
- [x] Lighthouse CI — 성능/접근성 경고 임계값

## 수동 검증 (법적·UX)

- [x] **만 19세 게이트** — 첫 방문 노출, E2E로 검증. 음주 관련 법적 고지("온라인 결제 후 매장 픽업만") 홈·매장에 표기
- [x] **가격 "참고용" 문구** — 전 시세 화면 유지("시세는 참고용이며 매장별로 다를 수 있어요")
- [x] **이미지 출처 표기** — `ImageAttribution`(사진 있을 때) + `beverage_images.license NOT NULL` + URL http(s) CHECK
- [x] **크롤링 소스 문서** — `SOURCES.md` 최신화(합법 소스만 활성, 스크래핑 비활성 스텁)
- [x] **에러/오프라인** — `ErrorState` 컴포넌트, SW 오프라인 시 캐시된 앱 셸 폴백
- [x] **PWA 업데이트** — 새 버전 감지 토스트 → 새로고침

## 배포 시 (크레덴셜 필요 — 별도)

- [ ] Vercel 프로덕션 배포 (`VERCEL_*` 시크릿)
- [ ] Supabase: `db push`(0001–0010) + 시드 + Edge Functions 배포(price-alert-check, restock-check 등) + 시크릿(VAPID/CRON_SECRET)
- [ ] Kakao Maps 키, Sentry DSN(선택)
- [ ] 모바일 실기기 스모크 — iOS Safari / Android Chrome (E2E는 webkit 모바일 뷰포트로 대체 검증)
- [ ] Supabase 일일 백업 on 확인 (`docs/security-audit.md`)
- [ ] 새 클라이언트 배포 후 서버 AI 함수 내리기 (운영자 실행, Supabase 자격 증명 필요):
  - [ ] `supabase functions delete label-scan`
  - [ ] `supabase functions delete shelf-scan`
  - [ ] `supabase functions delete wine-chat`
- [ ] `supabase secrets unset ANTHROPIC_API_KEY` (운영자 실행, 자격 증명 필요)
- [ ] 배포 후 `/stores` 지도 수동 확인 — CSP 적용 상태의 Kakao 지도는 Kakao 키가 없어 미확인
- [ ] WebKit(iOS Safari) E2E는 CI 결과로만 확인됨 — 로컬 미실행

## 배포 아님(로컬/기본 동작)

크레덴셜 없이 `npm run dev`로 전 기능 동작(AI는 사용자 키 등록 시) — 로컬 모드(시드 JSON + localStorage).
