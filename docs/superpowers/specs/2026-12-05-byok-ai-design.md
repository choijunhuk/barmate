# 개인 AI 키(BYOK) 설계

작성일: 2026-12-05 · 브랜치: `feat/byok-ai`

## 1. 목적과 이유

BarMate의 AI 기능(라벨 스캔, 선반 스캔, AI 소믈리에 챗)을 **서버 비용 없이** 사용자에게 제공한다.
앱 사용자가 **각자 자기 AI API 키**를 설정에 등록하면, 브라우저가 그 키로 AI 회사에 직접 요청한다.

현재 상태:
- AI는 Supabase Edge Function 3개(`label-scan`, `shelf-scan`, `wine-chat`)가 서버 시크릿
  `ANTHROPIC_API_KEY`로 Claude를 호출하는 구조. 비용은 운영자가 부담하고, 하루 스캔 5회·챗 10회로 제한.
- `src/lib/ai.ts`의 `aiAvailable()`이 `data.mode === 'supabase'`일 때만 true라서,
  기본값인 **로컬 모드에서는 AI 화면 3곳이 전부 "사용 불가"** 안내만 보인다.

## 2. 목표 · 비목표 · 안티목표

**목표**
- 설정 화면에서 AI 제공사를 고르고 키를 붙여넣고, 연결을 테스트하고, 저장하고, 삭제할 수 있다.
- 키가 저장돼 있으면 라벨 스캔·선반 스캔·AI 소믈리에가 **로컬 모드와 Supabase 모드 모두에서** 동작한다.
- 지원 제공사: **Gemini**(무료 키를 카드 없이 받을 수 있어 일반 사용자 진입장벽이 가장 낮음)와 **Claude**.
- 키 없는 사용자에게는 AI 화면이 "키를 등록하면 쓸 수 있어요" 안내와 설정 링크, 키 발급 방법 안내를 보여준다.
- 기존 품질 방어(DB에 없는 술 추천 금지, 라벨→DB 매칭, 선반→재료 매칭)는 그대로 유지한다.

**비목표** (이번에 안 함)
- 운영자 키로 AI를 대신 제공하는 서버 경로 — 제거한다.
- 사용량 제한(일일 쿼터) — 비용은 사용자 본인 부담이므로 없앤다. 제공사 자체 한도 에러만 안내.
- 기기 간/계정 간 키 동기화.
- OpenAI 등 세 번째 제공사 (어댑터 구조상 나중에 추가 가능해야 함).
- 챗 대화 이어가기(멀티턴), 챗 후보에 스피릿 추가 — 별도 개선 아이디어로 분리.
- 주변 바 추천 — 다음 프로젝트.

**안티목표** (동작해도 이러면 실패)
- 사용자 키가 BarMate 서버·Supabase·Sentry·analytics·URL 쿼리스트링 어디로든 나가면 실패.
- AI가 DB에 없는 와인/칵테일을 추천 카드로 띄우면 실패 (현재의 서버측 id 필터 방어가 사라지면 안 됨).
- 키 없는 사용자에게 AI 화면이 에러나 빈 화면으로 보이면 실패.

## 3. 제약

- **서버 AI 호출 0.** AI 요청은 브라우저 → 제공사 API 직행.
- **브라우저 직접 호출(CORS):** Gemini는 API 키 헤더로 브라우저 호출 가능.
  Claude는 `anthropic-dangerous-direct-browser-access: true` 헤더가 필요.
- **키는 반드시 헤더로.** Gemini는 `?key=` 쿼리 대신 `x-goog-api-key` 헤더를 쓴다.
  Sentry fetch breadcrumb에 URL이 기록되므로 쿼리스트링에 키를 넣으면 안 된다.
- **번들 예산:** 초기 로드 JS gzip 250KB(`scripts/bundle-budget.mjs`). AI 코드는 AI 화면 진입 시 동적 import.
- **XSS 노출:** 키가 브라우저 저장소에 있으므로 XSS가 곧 키 유출이다. 현재 `dangerouslySetInnerHTML`/`innerHTML` 사용처 0 — 유지.
- **개인정보 고지:** 사진과 질문이 사용자가 고른 AI 회사로 직접 전송된다는 사실을 설정 화면에 표시.
  Gemini 무료 티어는 입력이 구글 서비스 개선에 쓰일 수 있다는 약관이 있으므로(빌더가 현재 약관 문구 확인) 함께 안내.
- 만 19세 게이트, 절주 톤 등 기존 원칙 유지.

## 4. 방식 (Approaches)

| 방식 | 내용 | 트레이드오프 | 결정 |
|---|---|---|---|
| **A. 브라우저 직접 호출** | 키는 기기에 저장, 브라우저가 제공사 API 직접 호출. 프롬프트·필터는 `src/lib/ai/` 순수 함수로 이동 | 서버 비용 0, 로컬 모드에서도 동작, 키가 서버를 거치지 않음 / 키가 브라우저 저장소에 있어 XSS 위험, 프롬프트가 클라이언트에 노출(비밀 아님) | **채택** |
| B. 서버 중계 | 사용자 키를 요청마다 기존 Edge Function에 보내 서버가 대신 호출 | 코드 변경 최소 / Supabase 배포 필수, 로컬 모드 여전히 AI 불가, 사용자 키가 운영자 서버를 통과(신뢰·책임 문제) — 비용 0 목적과 상충 | 기각 |

A 내부 세부 선택 (Claude 판단):
- **AI 라이브러리 대신 제공사별 fetch 어댑터를 직접 작성.** 기존 코드도 Anthropic을 fetch로 직접 호출했고,
  제공사가 2곳이라 라이브러리 도입 이득보다 번들·의존성 비용이 크다.

## 5. 결정된 설계

### 5.1 키 저장 (`src/lib/ai/keyStore.ts`)
- 저장 형태: `{ provider: 'gemini' | 'claude', apiKey: string }` 하나만 (한 번에 제공사 1개).
- 기본은 `localStorage`에 저장. *(Claude 판단)* 설정 화면에 "이 기기에 기억하기" 체크(기본 on)를 두고,
  끄면 `sessionStorage`에 저장해 탭을 닫으면 사라지게 한다 — 공용 기기 사용자용.
- 키 값은 화면에 마스킹(`••••` + 끝 4자리)해서만 다시 보여준다.
- 키는 analytics 이벤트·Sentry·콘솔 로그에 절대 넣지 않는다.

### 5.2 제공사 어댑터 (`src/lib/ai/providers/`)
- 공통 인터페이스: 시스템 프롬프트 + 사용자 텍스트 + (선택) 이미지 1장(base64 JPEG) → **JSON 문자열**.
- Gemini: `generateContent` REST, `x-goog-api-key` 헤더, JSON 응답 모드(`responseMimeType: application/json`) 사용.
- Claude: Messages API, `x-api-key` + `anthropic-version` + `anthropic-dangerous-direct-browser-access` 헤더.
- 모델 ID는 제공사별 상수 1곳에서 관리 (5.8 빌더 몫).
- 에러를 공통 종류로 변환: `invalid_key`(401/403) · `rate_limited`(429) · `network` · `bad_response`(JSON 파싱 실패).

### 5.3 프롬프트·검증 로직 이동 (`src/lib/ai/` 순수 함수 + 단위 테스트)
서버 함수 3개의 동작을 그대로 옮긴다. React·네트워크와 무관한 순수 함수로 만들고 기존 `src/lib/*.test.ts` 패턴으로 테스트한다.

- **라벨 스캔:** 기존 SYSTEM 프롬프트 그대로. 응답 JSON → 영문명 부분일치로 `wines`/`spirits` 매칭
  (기존 로직 동일: `kind === 'spirit'`이면 spirits, 아니면 wines).
- **선반 스캔:** 기존 프롬프트 그대로. 응답 → `mixers_and_ingredients` 매칭(영문 양방향 부분일치 + 한글명 포함).
  결과 형태는 기존 `ShelfCandidate[]` 유지 → `MyBarPage`의 `ShelfScan` UI는 그대로.
- **AI 소믈리에 챗:**
  - 와인 후보: 기존 규칙 동일 — 예산/타입 조건 적용 후 가격 오름차순 20개.
  - 칵테일 후보: *(Claude 판단)* 이미 있는 `canMake.ts` 결과 중 **`status === 'ready'` 이면서
    `substitutionsUsed.length === 0`인 칵테일만** 사용 — 필수 재료(팬트리 제외)를 전부 **직접 보유**한 것.
    주의: `ready`는 perfect/good 대체재 사용도 포함하므로 `ready`만으로 거르면 안 된다.
    이 조건이 기존 서버 로직과 같고, 기존 프롬프트 규칙 "보유 재료 밖 재료가 필요한 레시피 금지"와도 맞는다.
  - 기존 시스템 프롬프트 그대로 (DB 외 추천 금지 절대 규칙 포함).
  - **응답 후 id 필터 필수:** 후보 목록에 없는 `wine_id`/`cocktail_id` 제거 (이전 서버측 이중 방어를 클라이언트로 이전).
  - 입력 검증(빈 메시지, 500자 제한)도 그대로.
- 데이터는 전부 기존 DataProvider(`listWines`, `listSpirits`, `listIngredients`, `listCocktails`,
  `listCocktailIngredients`, `listSubstitutions`, `listBarInventory`)에서 가져온다 → 두 모드 공통.

### 5.4 공개 API (`src/lib/ai.ts` 교체)
- `aiAvailable()` → **키가 저장돼 있으면 true** (모드 무관).
- `scanLabel`, `scanShelf`, `chatWine`의 함수 이름·반환 타입은 유지해 화면 쪽 변경을 최소화.
  내부만 Edge Function `invoke` → 어댑터 호출 + 5.3 로직으로 바뀐다.

### 5.5 화면
- **새 설정 화면** `/settings/ai`:
  ```
  ⚙️ AI 키 설정
  ┌──────────────────────────────┐
  │ 사용할 AI   [ Gemini ▾ ]     │
  │ API 키      [ •••••••••••• ] │
  │ ☑ 이 기기에 기억하기          │
  │ [연결 테스트]   ✅ 연결됨      │
  │ 🔒 키는 이 기기에만 저장돼요.  │
  │    BarMate 서버로 보내지 않아요 │
  │ 사진·질문은 선택한 AI 회사로   │
  │ 직접 전송돼요 (무료 키 약관 안내)│
  │ [키 삭제]   키 발급 방법 보기 → │
  └──────────────────────────────┘
  ```
  - 연결 테스트: 아주 짧은 텍스트 요청 1회로 키 유효성 확인. 성공해야 "저장" 활성화 *(Claude 판단: 잘못된 키 저장 방지)*.
  - 키 발급 방법: 제공사별 3~4단계 짧은 안내 + 공식 키 발급 페이지 링크.
- **AI 화면 3곳**(`ScanPage`, `ChatPage`, `MyBarPage`의 선반 스캔):
  - 키 없음 → 지금의 "Supabase 연결 시" 문구를 "AI 키를 등록하면 쓸 수 있어요 + 설정으로 가기" 안내로 교체.
    선반 스캔은 지금처럼 숨기지 말고 같은 안내 카드로 노출 *(Claude 판단: 기능 존재를 알리기 위해)*.
  - "하루 5회", "하루 10회" 문구 제거.
  - 에러 종류별 문구: 키 오류 → "키가 올바르지 않아요. 설정에서 확인해주세요" + 설정 링크 /
    한도 초과 → "AI 회사 사용 한도에 걸렸어요. 잠시 후 다시 시도해주세요" / 그 외 → 기존 실패 문구.
- 설정 진입점: AI 화면 안내 카드 + 앱 공통 위치 1곳(헤더 또는 내 바 화면 — 5.8 빌더 몫).

### 5.6 서버 정리 · 보안 헤더 · 문서
- **삭제:** `supabase/functions/label-scan/`, `shelf-scan/`, `wine-chat/`, `supabase/functions/_shared/ai.ts`
  (세 함수만 import 함, 다른 함수는 미사용 확인됨).
- **유지:** `ai_usage` 테이블·`consume_ai_quota` 마이그레이션(0001/0003)은 이력이므로 건드리지 않는다.
- **CSP 추가 — 빌드 시 `<meta>` 태그로 주입** *(Claude 판단)*:
  - `vercel.json`은 환경변수를 못 읽어서 배포마다 다른 Supabase·Sentry 주소를 정확히 넣을 수 없다.
    그렇다고 `*.supabase.co`, `*.ingest.sentry.io` 같은 와일드카드를 쓰면 공격자가 자기 Supabase/Sentry 프로젝트로
    키를 보낼 수 있어 의미가 없다. → **Vite 플러그인이 빌드 시 `index.html`에 CSP `<meta>`를 주입**하고,
    `VITE_SUPABASE_URL`·`VITE_SENTRY_DSN`에서 **정확한 origin**을 뽑아 넣는다(값이 없으면 해당 항목 생략).
  - `connect-src`: self + (정확한) Supabase origin + Gemini/Anthropic API + Kakao + (정확한) Sentry origin. 와일드카드 금지.
  - `script-src`: self + Kakao SDK 도메인 + `index.html`의 인라인 테마 스크립트 **sha256 해시**(플러그인이 계산).
  - `meta` CSP는 Report-Only를 지원하지 않으므로 처음부터 적용(enforce)한다. 대신 E2E 스모크와
    지도·음료 이미지·Sentry 동작을 직접 확인한 뒤 배포한다.
  - 한계: 음료 이미지가 여러 외부 출처에서 오므로 `img-src`는 넓게 둘 수밖에 없고, 이미지 요청으로 데이터를
    빼낼 여지가 남는다 → CSP는 **부분 방어**이며 1차 방어는 XSS 싱크를 만들지 않는 것.
- **배포된 서버 함수 내리기 (운영자가 직접 실행)** — 저장소에서 지워도 Supabase에 배포된 함수는 계속 살아 있고,
  `ANTHROPIC_API_KEY`로 운영자 비용이 나갈 수 있다. `docs/launch-checklist.md`에 아래 단계를 추가한다:
  새 클라이언트 배포 후 `supabase functions delete label-scan`, `shelf-scan`, `wine-chat` 실행,
  이어서 `supabase secrets unset ANTHROPIC_API_KEY`. 업데이트 전의 옛 PWA 화면은 그 사이 AI 호출이 실패하지만,
  기존 PWA 업데이트 흐름으로 새 버전으로 넘어가므로 허용한다. 자격 증명이 필요하므로 빌더가 아니라 운영자가 실행한다.
- **문서 갱신:** README의 "AI 기능" 절(시크릿·배포 단계 → 키 등록 안내), ARCHITECTURE의 AI 절과 원칙
  ("키는 Edge Function 뒤에만" → "사용자 키, 브라우저 직행"), `docs/security-audit.md`의 rate limiting 절,
  `.env.example`의 ANTHROPIC 주석.

### 5.7 알려진 한계 (이번 범위 밖, 기존부터 있던 문제)
- 앱에 **로그인 화면이 없다.** 그래서 Supabase 모드에서 로그인하지 않은 사용자는 RLS 때문에 `listBarInventory`가
  빈 배열이 된다 → 챗이 칵테일을 추천하지 못한다. 선반 스캔의 "N개 등록"은 `addBarItem`이
  "로그인이 필요합니다"로 실패하는데, `saveChecked`가 이 에러를 잡지 않아 화면에 아무것도 안 뜬다.
- 이번 작업의 "Supabase 모드에서도 동작"은 **AI 호출과 결과 표시까지**를 뜻한다. 로그인 도입은 별도 작업.
  (선반 스캔 등록 실패를 화면에 보여주는 정도의 작은 처리는 빌더 재량.)

### 5.8 빌더에게 맡기는 것
- 제공사별 기본 모델 ID (각 제공사의 현재 저렴한 비전 지원 모델; Gemini는 무료 티어에서 쓸 수 있는 Flash 계열).
- 설정 화면의 앱 공통 진입점 위치, 세부 UI 카피, 기존 디자인 시스템(`primitives.tsx`, `states.tsx`) 활용 방식.
- 키 형식 사전 검증 여부(예: 접두사 확인) — 연결 테스트가 최종 판정.
- CSP의 정확한 도메인 목록 (실제 로드되는 리소스 확인 후 확정).
- 테스트 구성 — 단, 5.3의 매칭·필터·후보 생성 함수는 단위 테스트 필수, 키가 analytics/로그로 나가지 않는다는 테스트 권장.
