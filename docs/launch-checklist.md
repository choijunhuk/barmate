# 런칭 체크리스트

## 자동 검증 (CI + 스크립트)

- [x] `npm run test` — 단위/통합 620 통과 (59 파일)
- [x] `npm run e2e` — Playwright 18 (스모크 5: 게이트→온보딩→추천 / 홈바→칵테일 / 스피릿 / 페어링 / 다크모드 · BYOK 2 · CSP 1 · 주변 바 4: 키 없음 안내 / 셀러 📍 / 매장→바 / 칵테일 상세→바 · 메뉴판 스캔 2: 키 없음 안내 / 사진→추천→이걸로 기록 · 매대 스캔 2: 키 없음 안내 / 진열대 사진→채널 대비 %→살 만한 술→상세, AI 요청에 셀러·매장 없음 · 앱 설치 2: 아이폰 안내 시트가 화면 안에 뜨고 닫으면 다시 와도 숨김 / 설치 제안이 오면 안내 대신 설치 창)
- [x] `npm run verify:seed` — 시드 분포/FK 게이트
- [x] `npm run budget` — 초기 로드 gzip ≤ 250KB (현재 109.6KB)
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

- [x] Vercel 프로덕션 배포 — https://barmate-chi.vercel.app (2026-12-06, v0.5.0). Vercel GitHub 연동: `main` 머지 → 프로덕션, PR → preview. 확인함: 깊은 경로(`/cellar` 등) SPA rewrite 200, `/sw.js` no-cache, `/assets/*` immutable, SW 활성·캐시 `barmate-v2`, 콘솔 오류 0, 데스크톱 Chrome에서 `앱 설치` 버튼(설치 제안 모드) 노출
- [x] Vercel 환경변수 `VITE_KAKAO_MAP_KEY` (2026-12-06, Production) — 카카오맵 **무료 쿼터를 받는 기존 앱**의 JavaScript 키, 그 키의 JavaScript SDK 도메인에 `https://barmate-chi.vercel.app` 등록. 무료 쿼터는 계정에서 카카오맵을 처음 켠 앱 하나만 받는다 — 새 앱에서 켜면 유료(월렛 연결 필요)
- [ ] Vercel 환경변수 `VITE_SUPABASE_URL`·`VITE_SUPABASE_ANON_KEY` — 보류: Supabase 무료 플랜의 활성 프로젝트 2개 한도가 차서 BarMate 프로젝트를 못 만듦(기존 프로젝트 일시정지 또는 Pro 필요). 그동안 로컬 모드(시드 + 기기 저장)로 동작
- [ ] Supabase: `db push`(0001–0013) + 시드 + Edge Functions 배포(price-alert-check, restock-check 등) + 시크릿(VAPID/CRON_SECRET)
- [x] Kakao Maps 키 (위 `VITE_KAKAO_MAP_KEY`)
- [ ] Sentry DSN(선택)
- [ ] 모바일 실기기 스모크 — iOS Safari / Android Chrome (E2E는 webkit 모바일 뷰포트로 대체 검증)
- [ ] Supabase 일일 백업 on 확인 (`docs/security-audit.md`)
- [ ] **0012(`cellar_place`)를 새 클라이언트 배포 전에 적용** — 장소 없는 기록은 0012 전에도 저장되지만, 장소 붙은 기록은 컬럼이 없어 저장에 실패한다
- [ ] 새 클라이언트 배포 후 서버 AI 함수 내리기 (운영자 실행, Supabase 자격 증명 필요):
  - [ ] `supabase functions delete label-scan`
  - [ ] `supabase functions delete shelf-scan`
  - [ ] `supabase functions delete wine-chat`
  - [ ] `_shared`(AI 공용 모듈)는 배포 대상이 아닌 소스 디렉터리 — repo에서 이미 제거됨, 서버에서 따로 지울 것 없음
- [ ] `supabase secrets unset ANTHROPIC_API_KEY` (운영자 실행, 자격 증명 필요)
- [x] 배포 후 `/stores` 지도 수동 확인 — 2026-12-06 프로덕션(데스크톱 Chrome)에서 확인: 지도 타일·매장 마커 표시, 콘솔 오류·CSP 위반 0. **https(프로덕션 또는 Vercel preview)에서 확인할 것** — `vite preview`(http)로는 안 됨: 스크립트 출처는 https만 허용하는데 Kakao SDK가 프로토콜 상대 URL(`//`)로 로드함
- [ ] WebKit(iOS Safari) E2E는 CI 결과로만 확인됨 — 로컬 미실행

## 실제 키 스모크 (배포 전 · Vercel preview https에서)

mock 기반 테스트로는 제공사의 실제 응답·CORS·과금 동작을 검증할 수 없다. 아래를 실제 키로 확인한다.

- [ ] **Gemini 무료 키**: 연결 테스트 → 라벨 스캔 → 선반 스캔 → 소믈리에 채팅, 네 가지 모두 성공
- [ ] **Gemini 잘못된 키**: "키가 올바르지 않아요" 안내와 "AI 키 설정 열기" 링크가 보임. `인터넷 연결이 불안정해요…` 문구가 나오면(네트워크 오류) 제공사가 4xx 응답에 CORS 헤더를 주지 않는 것일 수 있음 — 연결이 정상인데도 나오면 — 원인 확인 필요
- [ ] **Claude 키**: 같은 네 가지 흐름 모두 성공
- [ ] **크레딧 없는 Claude 계정**: 결제(크레딧) 안내 문구가 보임
- [ ] 모델 ID(`gemini-3.8-flash`, `claude-haiku-5-5`), Gemini `thinkingConfig.thinkingLevel: 'low'`, Claude `output_config.effort: 'low'`는 이 스모크로만 검증할 수 있다 (단위 테스트는 요청 모양만 확인)
- [ ] **Kakao 키로 `/bars` 스모크 (https)**:
  - [x] `/bars` 결과의 실제 `category_name` 문자열이 `places.test.ts` 픽스처와 맞는지 — 다르면 픽스처와 분류 규칙을 고친다. 2026-12-06 강남역 반경 2km 키워드 검색 결과(아래 두 차이는 같은 날 고침: 술집 아래 단계를 위에서부터 보고, 주변 바 추천에서는 와인·칵테일·위스키·`바`가 아닌 술집 업종을 뺌. 사용자가 직접 치는 `바 찾기` 검색은 술집 전부 유지):
    - `와인바` → `음식점 > 술집 > 와인바`, `칵테일바` → `음식점 > 술집 > 칵테일바` — 픽스처와 같음
    - 더 깊은 분류가 있음: `음식점 > 술집 > 칵테일바 > 야화 혼술바` — 지금 규칙은 마지막 단계만 봐서 칵테일바로 못 알아보고 검색어 종류로 대신 분류함
    - `음식점 > 술집 > 위스키바` 분류는 안 나옴. `위스키바` 검색 결과는 `칵테일바`·`와인바`·`술집`·`호프,요리주점`이고, 호프집도 술집이라 통과해 위스키바로 분류됨
  - [x] services 요청에 CSP 위반이 없는지 (콘솔·네트워크 확인) — 2026-12-06 프로덕션 `/bars`에서 콘솔 오류·CSP 위반 0, 지도·결과 목록 정상
  - [ ] 셀러 폼의 `바 찾기`가 동작하는지
  - [ ] Sentry breadcrumb에 `dapi.kakao.com` 쿼리 스트링(`x`/`y` 좌표)이 없는지 (DSN 설정 시)
- [ ] **메뉴판 스캔 실키 스모크 (Gemini·Claude 각각)**: 실제 바 메뉴판 사진(한글·영문 혼합)과 잔 와인 리스트(품종 이름만 적힌 메뉴)로 메뉴가 읽히는지, `다음 페이지 추가`로 두 번째 장이 합쳐지는지, 추천 카드의 `이걸로 기록`이 셀러 폼을 미리 채우는지. 가격·이름 오독이 심하면 `MENU_SYSTEM` 프롬프트를 조정한다
- [ ] **매대 스캔 실키 스모크 (Gemini·Claude 각각)**: 가격표가 함께 보이는 실제 마트 진열대 사진으로 술 이름·가격·용량이 읽히는지, 1L·1.75L 병이 700ml 환산으로 비교되는지, `옆 칸 더 찍기`로 합쳐지는지. 가격 오독이 심하면 `AISLE_SYSTEM` 프롬프트를 조정한다
- [ ] **앱 설치 (https, 실기기)**: Android Chrome에서 헤더 `앱 설치` → 브라우저 설치 창 → 홈 화면 아이콘으로 열면 버튼이 사라지는지(설치 제안은 Chrome이 정한 시점에 와서 첫 화면에 바로 안 보일 수 있음). iPhone Safari에서 `앱 설치` → 안내대로 홈 화면에 추가되는지(iOS 버전마다 공유 버튼 위치가 달라 문구가 맞는지 확인). 카카오톡으로 링크를 열었을 때 "다른 브라우저로 열기" 안내가 맞는지
- [ ] **매대 스캔 화면 안 카메라 (https, 실기기)**: iOS Safari·Android Chrome에서 `카메라로 찍기` → 후면 카메라 → `찍기`가 동작하는지, 권한 거부 시 `카메라로 진열대 찍기` 대체 버튼이 보이는지, 화면을 떠나면 카메라 표시등이 꺼지는지

## 배포 아님(로컬/기본 동작)

크레덴셜 없이 `npm run dev`로 전 기능 동작(AI는 사용자 키 등록 시) — 로컬 모드(시드 JSON + localStorage).
