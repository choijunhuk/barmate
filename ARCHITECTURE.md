# BarMate (구 WineMate) 아키텍처

한국 사용자를 위한 홈바 통합 웹앱 — 와인 + 칵테일 + 스피릿(위스키/양주) + 홈바 인벤토리.

## BarMate 확장 설계 (E0 승인 결정)

**wines 유지 + spirits/cocktails 신설** (beverages 상위 테이블 통합안 기각 — 재작성 비용·회귀 위험 대비 이득 없음):

```
wines ─┐                    spirits ──┬── mixers_and_ingredients.spirit_id
       ├─ pairings.wine_id /          │      (재료 마스터: spirit|liqueur|mixer|juice|syrup|garnish|bitters)
       │  spirit_id / cocktail_id     │
       ├─ cellar_entries (3종 참조)    ├── cocktails ── cocktail_ingredients ── ingredients
       ├─ price_records (wine|spirit) │
       └─ store_inventory (wine|spirit) └── restock_alerts (price_alerts 패턴)

ingredient_substitutions: 재료 대체재 그래프 (perfect|good|emergency)
  — canMake 엔진은 단일 홉만 탐색 → 그래프 순환이 있어도 무한루프 불가 (테스트 강제)
user_bar_inventory: 홈바 보유 재료 (unique(user_id, ingredient_id))
```

- 공통 지점은 `BeverageRef` 유니온(src/types) + `beverages` SQL 뷰(0005) 하나로 관리.
  주종 추가 시(맥주/사케) 이 두 곳에 팔만 추가하면 됨 — supertable 마이그레이션 불필요.
- 기존 테이블 확장은 전부 nullable 컬럼 추가 + CHECK 재정의 → **기존 데이터·시드 무손실**.
- 오픈 타이머 분기: 와인=일(`openDaysLeft`), 스피릿=월(`spiritMonthsLeft`), 재료=일(`ingredientDaysLeft`).

## 스택

React 18 + TypeScript + Vite / Zustand / Tailwind CSS v4 / React Router v6 / Supabase / Kakao Maps / 사용자 AI 키(Gemini/Claude) 브라우저 직접 호출 / Vitest + RTL / Vercel + PWA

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
  functions/      # Edge Functions (price-alert-check, restock-check, price-sync, image-sync)
docs/             # 데이터 수급 전략 등
```

## 라우트

하단 탭(도메인): `/` 홈 · `/recommend` 와인 · `/cocktails` 칵테일 · `/spirits` 스피릿 · `/bar/*` 내 바(인벤토리+다이어리)
기능 라우트: `/onboarding` · `/pairing` · `/stores` · `/cellar/*` (하위호환) · `/party` · `/gift` ·
`/bars` (주변 바) · `/scan` · `/menu-scan` (바 메뉴판 스캔) · `/chat` · `/guide/*` (사전/로드맵/서빙/바텐딩) · `/share/:code` · `/wine/:id` · `/spirit/:id` · `/cocktail/:id`

## 메뉴판 스캔 (`/menu-scan`)

- `src/features/menu/`: lazy 라우트. 진입점은 바 카드 `메뉴판 보고 고르기`(`location.state.place`로 바 전달), 홈 카드, `/scan` 하단 링크. 홈·Layout은 메뉴 코드를 import하지 않는다(일반 `<Link>`)
- 흐름: **사진만 AI로, 취향 계산은 기기 안.** 메뉴판 사진(1600px)만 제공사로 보내 메뉴 항목을 받고(`scanMenu`), 셀러 기록 기반 취향 계산·점수(`menuPick.ts`)는 브라우저에서 한다. 셀러 기록·평점·바 정보는 요청에 넣지 않는다
- 스캔 결과는 모듈 메모리(`menuSession.ts`, 3시간 TTL)에만 두고 storage·URL·서버에 넣지 않는다. analytics는 `menu_scan`에 숫자 3개(items·picks·pages)만
- `이걸로 기록` → `/cellar`로 `{ addDrink }`(+알려진 바면 `addPlace`) 전달, DB에 없는 술은 직접 입력란이 미리 채워진다
- 다음 잔: 오늘 밤 기록한 술(`drank_at`이 오늘, 새벽 6시 전이면 어제도)은 `rankMenu`가 기본으로 추천에서 빼고 목록에 `오늘 마셨어요`로 표시한다. `오늘 마신 술도 추천에 넣기` 선택만 localStorage `winemate.menuIncludeTonight`에 기억한다(스캔 결과는 여전히 메모리에만). 오늘 밤 마신 술은 이유·경고에 오늘 밤 평점을 쓴다(예전 평점이 더 높아도 `오늘 ★n`은 오늘 값). 날짜는 기기 로컬 기준이라 테스트는 `TZ=Asia/Seoul`로 고정(`vite.config.ts` `test.env`)

## 주변 바 (`/bars`)

- `src/features/nearby/`: `/bars` 화면 — 추천·와인바·칵테일바·위스키바 탭(`?kind=wine|cocktail|whisky`로 초기 탭), 취향 순 목록, 다녀온 바, 지도. lazy 라우트라 Kakao SDK·`places.ts`는 홈/Layout 번들에 들어가지 않는다
- 진입점: 홈 카드, `/stores` 링크, 와인·칵테일·스피릿 상세의 "바에서 마시기"
- 개인정보: 현재 좌표는 Kakao 검색에만 쓰고 메모리에만 둔다(저장·URL·analytics 제외). Sentry breadcrumb에서는 Kakao 요청 URL의 쿼리를 지운다(`beforeBreadcrumb`, 좌표 `x`/`y` 제거). 셀러 기록의 `place`는 사용자의 위치가 아니라 **바의 위치**다
- 키가 없으면 탭·운전 경고·다녀온 바만 보여준다

## 원칙

- 데이터 주도: 와인/페어링/매장 데이터는 로직과 분리 (시드 JSON ↔ Supabase 테이블 1:1)
- 추천/페어링 로직은 React 무관 순수 함수 (`lib/`) — 단위 테스트 대상
- AI 키는 사용자 기기에만 저장, 요청은 제공사로 직행(서버 경유 없음). CSP `connect-src` 허용 목록으로 전송처 제한
- 비로그인으로 추천/페어링/매장 전부 열람 가능. 셀러만 계정(로컬 모드는 기기 저장)
- 주류 온라인 판매 불가 → 픽업 컨셉. 모든 가격에 "참고용" 문구, 만 19세 게이트

## 순수 로직 모듈 (src/lib/ — 핵심 로직은 단위 테스트 보유)

| 모듈 | 역할 |
|---|---|
| `recommend.ts` | 가중 유클리드 취향 매칭 (단맛3>바디2>산미1), beginner 부스트, 예산 하드컷, 탐험 슬롯, 룰렛 |
| `pairing.ts` | 2단계 페어링: specific(4점+, 특정 와인) 상단 / category(타입 전반) 하단 |
| `price.ts` | 채널별 최신가, 최저가, 히스토리 |
| `cellar.ts` | 취향 7:3 자동 학습, 오픈 타이머 D-day, 통계, 사진 압축(5MB 게이트) |
| `party.ts` | 코스 구성(스파클링→메인→디저트), 예산 배분 25/60/15, 예산 초과 안내, 병당 5잔 |
| `gift.ts` | 수신자별 안전 추천 (유명 브랜드 + beginner 가중) |
| `mood.ts` | 월/시간 기반 무드 배너 룰 |
| `share.ts` | 취향 공유 코드 (취향 4수치만 — 개인정보 제외, 테스트로 강제) |
| `canMake.ts` | **킬러 기능**: 지금 만들 수 있는 칵테일 (대체재 단일 홉, ready/emergency/one_more), 쇼핑리스트 합산, 인분 배수 |
| `bar.ts` | 재료 오픈 타이머 + 소모 임박 → 칵테일 제안 |
| `spirit.ts` | 마시는 법 추천, 하이볼 빌더 룰, "지금이 살 때" 지표(6개월 평균 대비), 월 단위 타이머 |
| `search.ts` | 통합 검색 (beverages 뷰의 로컬 동등 구현) |
| `kakao.ts` | Kakao SDK 공용 로더(`loadKakao`)·키 조회(`getKakaoKey`)·장소 문서 타입. 키가 없으면 SDK를 로드하지 않음 |
| `places.ts` | Kakao 장소 검색(`searchNearbyBars`·`searchBarsByKeyword`) → 술집만 골라 `BarPlace`로 변환, `category_name` 기반 바 종류 분류 |
| `barTaste.ts` | 최근 셀러 기록 30건으로 바 종류(와인/칵테일/위스키) 취향 순서 계산 → `/bars` 추천 탭 정렬 |
| `barVisits.ts` | 셀러 기록의 `place` 스냅샷을 바별 방문(횟수·평균 평점·마신 술)으로 집계, "다시 갈 만한 곳" 판정 |
| `menuPick.ts` | 메뉴판 추천 — 셀러 최근 30건으로 취향(종류·베이스·단맛) 계산(`computeMenuTaste`)하고 메뉴 항목 점수·이유를 매김(`rankMenu`). 과거 평점은 DB id·이름 두 경로 중 가장 최근 기록 것을 쓴다. 전부 기기 안에서 계산하며 제공사 코드는 import하지 않는다 |
| `alcohol.ts` | 도수 트래커 — 주간 순수 알코올 g 환산, 절주 톤 (조장 문구 금지) |

## AI (사용자 키 — 브라우저 직접 호출)

서버 AI 호출은 없다. 사용자가 등록한 Gemini/Claude 키로 브라우저가 제공사 API를 직접 호출한다. 설계: [`docs/superpowers/specs/2026-12-05-byok-ai-design.md`](docs/superpowers/specs/2026-12-05-byok-ai-design.md)

- `src/lib/ai/keyStore.ts`: 키 저장 — "기억하기" on이면 localStorage, off면 sessionStorage (키 `winemate.aiKey`)
- `src/lib/ai/providers/`: Gemini·Claude 어댑터. 키는 요청 헤더로만 전송 (URL·로그·analytics·Sentry 제외)
- `src/lib/ai/label.ts` · `shelf.ts` · `chat.ts`: 서버 함수에서 이전한 프롬프트·DB 매칭·후보 생성
- `src/lib/ai/menu.ts`: 메뉴판 스캔용 프롬프트(`MENU_SYSTEM`)·응답 정규화·DB 매칭(정확히 같은 이름 우선, 부분일치는 단어 단위로 가장 구체적인 이름 — `House Espresso Martini`는 Martini가 아니라 Espresso Martini)
- `src/lib/ai/index.ts`: 공개 API (`scanLabel` / `scanShelf` / `scanMenu` / `chatWine` / `testAiKey`). lazy 라우트에서만 import
- 설정 화면: `/settings/ai` (키 등록·연결 테스트·삭제)
- DB 외 와인 추천 방지는 이중 방어 유지: 프롬프트 규칙 + 클라이언트 측 id 필터(`filterRecommendations`)
- CSP: 빌드 시 `<meta>`로 주입(`src/lib/csp.ts` + `vite.config.ts` 플러그인). `connect-src`는 정확한 origin 허용 목록이지만 `img-src`는 열려 있어 **부분 방어**
- 쿼터·과금은 제공사 측. 기존 `ai_usage` 테이블·`consume_ai_quota`는 레거시(마이그레이션 이력으로만 유지)
- `price-alert-check`: pg_cron 일일 실행 → 목표가 도달 시 웹 푸시

알려진 한계: CSP 적용 상태의 Kakao 지도는 이 환경에 Kakao 키가 없어 수동 확인하지 못했다(배포 전 `/stores` 직접 확인 필요). WebKit E2E는 CI에서만 돈다. `/bars`도 실제 Kakao 키로는 확인하지 못했다(키 검색 결과 `category_name` 형식, services CSP, 셀러 폼 `바 찾기` — 배포 전 https에서 확인).

## Phase 진행 상태 — 전체 완료

- [x] Phase 0 — 셋업 · [x] 1 — 데이터+시드 · [x] 2 — 온보딩+추천 · [x] 3 — 페어링
- [x] Phase 4 — 시세+매장 · [x] 5 — 셀러 · [x] 6 — 파티/선물/무드
- [x] Phase 7 — AI · [x] 8 — 콘텐츠+소셜 · [x] 9 — PWA+마무리
