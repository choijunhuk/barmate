# WineMate 아키텍처

한국 사용자를 위한 와인 추천/시세/픽업/페어링 통합 웹앱.

## 스택

React 18 + TypeScript + Vite / Zustand / Tailwind CSS v4 / React Router v6 / Supabase / Kakao Maps / Anthropic API (Edge Function 경유) / Vitest + RTL / Vercel + PWA

## 데이터 계층 — 이중 모드 (핵심 설계)

세션·개발 환경에 백엔드 크레덴셜이 없어도 전체 앱이 동작하도록 데이터 접근을 추상화한다.

```
src/lib/data/
  types.ts        # DataProvider 인터페이스 (모든 데이터 접근의 계약)
  local.ts        # 로컬 어댑터: 시드 JSON(정적) + localStorage(유저 데이터)
  supabase.ts     # Supabase 어댑터: 실 DB/Auth/Storage
  index.ts        # VITE_SUPABASE_URL 존재 여부로 자동 선택
```

- `VITE_SUPABASE_URL` 미설정 → **local 모드**: 와인/페어링/매장/시세는 `src/data/seed/*.json`, 프로필/셀러/알림은 localStorage. 인증 불필요.
- 설정 시 → **supabase 모드**: `supabase/migrations/`의 스키마 + RLS 사용.
- UI/기능 코드는 DataProvider만 사용 — 모드를 모른다.

## 폴더 구조

```
src/
  features/       # 도메인별 (home, onboarding, recommendation, pairing,
                  #  stores, cellar, party, gift, scan, chat, guide, share)
  components/ui/  # 공용 컴포넌트 (Layout, 카드, 빈/에러 상태 등)
  lib/            # data/ 어댑터, recommend.ts(순수 함수), utils
  stores/         # zustand 스토어
  types/          # 중앙 타입 (DB 스키마 미러)
  data/seed/      # 시드 JSON (와인/페어링/매장/시세)
supabase/
  migrations/     # 스키마 + RLS SQL
  functions/      # Edge Functions (label-scan, wine-chat, price-alert-check)
docs/             # 데이터 수급 전략 등
```

## 라우트 (고정 셸)

`/` 홈 · `/onboarding` 취향 테스트 · `/recommend` 추천 · `/pairing` 페어링 ·
`/stores` 매장 · `/cellar/*` 다이어리(+stats) · `/party` · `/gift` · `/scan` ·
`/chat` · `/guide/*` 사전/로드맵/서빙 · `/share/:code` 취향 공유 · `/wine/:id` 상세

## 원칙

- 데이터 주도: 와인/페어링/매장 데이터는 로직과 분리 (시드 JSON ↔ Supabase 테이블 1:1)
- 추천/페어링 로직은 React 무관 순수 함수 (`lib/`) — 단위 테스트 대상
- Anthropic API 키는 Edge Function 뒤에만 존재. 클라이언트 노출 금지
- 비로그인으로 추천/페어링/매장 전부 열람 가능. 셀러만 계정(로컬 모드는 기기 저장)
- 주류 온라인 판매 불가 → 픽업 컨셉. 모든 가격에 "참고용" 문구, 만 19세 게이트

## Phase 진행 상태

- [x] Phase 0 — 셋업 (스캐폴드, 라우트 셸, 폴더 구조)
- [ ] Phase 1 — 데이터 모델 + 시드
- [ ] Phase 2 — 온보딩 + 추천 엔진
- [ ] Phase 3 — 페어링
- [ ] Phase 4 — 시세 + 매장
- [ ] Phase 5 — 셀러 다이어리
- [ ] Phase 6 — 파티/선물/무드
- [ ] Phase 7 — AI
- [ ] Phase 8 — 콘텐츠 + 소셜
- [ ] Phase 9 — PWA + 마무리
