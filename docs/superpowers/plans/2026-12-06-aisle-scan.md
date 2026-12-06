# 매대 스캔 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/aisle-scan`에서 마트 진열대 사진(화면 안 카메라 또는 갤러리)을 사용자 AI 키로 읽고, 상품마다 다른 채널 대비 몇 % 싼지/비싼지와 "좋아할 것 같아요"를 보여주며, 취향+가격으로 살 만한 술 최대 3개를 고른다.

**Architecture:** AI는 사진에서 상품·가격·용량만 읽는다(`src/lib/ai/aisle.ts`, `scanAisle`). 비교(`src/lib/aisle/compare.ts`)·내가 본 가격(`src/lib/aisle/seenPrices.ts`)·추천(`src/lib/aisle/pick.ts`)은 브라우저 안 순수 로직. 화면은 lazy 라우트 `src/features/aisle/AisleScanPage.tsx`, 카메라는 `src/components/CameraCapture.tsx`, 결과는 모듈 메모리(`aisleSession.ts`).

**Tech Stack:** React 18 + TypeScript, React Router v6 (lazy), Zustand, Tailwind v4, BYOK `generate()`, Vitest + RTL(jsdom), Playwright.

**Spec:** `docs/superpowers/specs/2026-12-06-aisle-scan-design.md`

## Global Constraints

- AI 요청: `generate` 두 번째 인자는 정확히 `{ system: AISLE_SYSTEM, text: AISLE_USER_TEXT, image: { base64, mediaType: 'image/jpeg' }, maxTokens: AISLE_MAX_TOKENS }`. 셀러·프로필·매장 선택은 넣지 않는다.
- 사진 압축: `MENU_IMAGE`(1600px, 0.85, 15MB)를 그대로 쓴다.
- 한도: 한 장 30개(`AISLE_PAGE_LIMIT`), 합계 60개(`AISLE_TOTAL_LIMIT`), 6장(`AISLE_MAX_SHOTS`), 토큰 2500.
- 기준 용량: 와인 750ml, 스피릿 700ml. 판정 경계 `FAIR_PCT = 5`. 오래된 시세 `STALE_DAYS = 90`.
- 내가 본 가격: `localStorage['winemate.seenPrices']`, 최대 300개, 365일 만료, 위치·사진 없음.
- analytics: `track('aisle_scan', { items, matched, priced, picks, shots })` 숫자만.
- 번들: `/aisle-scan`은 lazy. `HomePage`·`Layout`은 `src/lib/aisle/*`·`src/lib/ai/aisle.ts`를 import하지 않는다. 초기 JS gzip ≤ 250KB.
- 문구: "시세는 참고용이며 매장별로 다를 수 있어요", "주류는 온라인 결제 후 매장 픽업(스마트오더)만 가능해요".

## Review Focus

- 용량을 못 읽은 1L 병 — 표준 병으로 가정하되 펼친 표에 "용량이 다르면 비교가 맞지 않을 수 있어요"가 보여야 한다 (Task 4 테스트).
- 지금 매장과 같은 채널의 옛 시세가 "다른 곳보다 싸요" 판정에 끼면 안 된다 (Task 4).
- 매장을 고르지 않고 찍으면 내가 본 가격을 저장하지 않는다 (Task 8).
- 카메라 화면을 떠나면 트랙이 멈춘다 (Task 7).
- 데일리샷처럼 받침 있는 채널 이름의 조사("데일리샷과", "데일리샷이") (Task 4).

---

### Task 1: 트레이더스 채널 + 스피릿 픽업 매장

**Files:** `src/types/index.ts`, `src/lib/price.ts`, `supabase/migrations/0013_traders_channel.sql`, `src/features/stores/StoresPage.tsx`, `src/features/stores/StoresPage.test.tsx`

- [ ] `Channel`에 `'traders'`, `CHANNEL_LABEL.traders = '이마트 트레이더스'`. 마이그레이션 `alter type sales_channel add value if not exists 'traders';`
- [ ] 테스트: `/stores?spirit=johnnie-walker-red` → `listSpiritStoreInventory` 재고 매장만, "<스피릿 이름> 재고가 있는 매장이에요".
- [ ] StoresPage: `spirit` 파라미터 → `useBarStore` 스피릿 이름 + 재고 필터. 커밋.

### Task 2: 이름 매칭 공용화

**Files:** `src/lib/ai/menu.ts`, `src/lib/ai/menu.test.ts`

- [ ] `export function matchByName<T extends Named>(names: (string | null | undefined)[], rows: T[]): T | null` — 정확 일치 → 가장 구체적인 부분일치(기존 로직). `matchMenuItem`은 이것을 쓴다.
- [ ] 테스트: `matchByName(['Johnnie Walker Red Label 1L'], spirits)` → 조니워커 레드, `matchByName(['Gin'], …)` → null. 기존 메뉴 테스트 통과. 커밋.

### Task 3: 진열대 판독

**Files:** `src/lib/ai/aisle.ts`, `src/lib/ai/aisle.test.ts`, `src/lib/ai/index.ts`, `src/lib/ai/index.test.ts`

- [ ] `AisleItem { name, name_ko, kind: 'wine'|'spirit'|'beer'|'other', price_krw, volume_ml }`, `AISLE_SYSTEM`(스펙 5.2 그대로), `AISLE_USER_TEXT`, 상수들, `parseAisleItems(raw)`, `mergeAisleItems(prev, next)`, `aisleKey(item)`.
- [ ] 테스트: 범위 밖 가격·용량 → null, 이름 없음·중복 제외, 30개 제한, 같은 이름 700ml/1L 둘 다 유지, 합계 60개.
- [ ] `scanAisle(file)` + 테스트: generate 인자 고정, 실패 문구 "진열대를 읽지 못했어요…". 커밋.

### Task 4: 가격 비교

**Files:** `src/lib/aisle/compare.ts`, `src/lib/aisle/compare.test.ts`

- [ ] `REF_ML`, `toRefPrice`, `ageLabel(date, now)`(오늘/N일 전/N개월 전 기준), `compareShelfPrice({ price, volumeMl, kind, here, records, seen, now })` → `{ refPrice, converted, volumeKnown, verdict, cheapest, diffPct, others, here }`, `verdictText(c)` → `{ text, tone }`, 조사 도우미.
- [ ] 테스트: 1L 36,900 → 25,830 환산; 같은 채널 제외; 내가 본 가격이 더 최신이면 그 채널 값 교체; diff 0 → best "기록된 시세 중 최저", −12 → "데일리샷보다 12% 싸요", +5 → fair "데일리샷과 비슷해요 (+5%)", +6 → "롯데마트가 6% 더 싸요"; 90일 초과 stale; 다른 채널 없음 → unknown. 커밋.

### Task 5: 내가 본 가격

**Files:** `src/lib/aisle/seenPrices.ts`, `src/lib/aisle/seenPrices.test.ts`

- [ ] `SeenPrice`, `loadSeenPrices(now)`, `rememberSeenPrices(list, now)`, `clearSeenPrices()`.
- [ ] 테스트: 같은 (kind,id,channel) 덮어쓰기, 300개 상한(오래된 것 버림), 365일 만료, 깨진 JSON → [], 저장 예외 무시. 커밋.

### Task 6: 추천

**Files:** `src/lib/aisle/pick.ts`, `src/lib/aisle/pick.test.ts`

- [ ] `rankAisle(items, ctx)` → `{ rows: AisleRow[], picks: AisleRow[] }` (스펙 5.6 규칙). `AisleRow`에 `match`, `compare`, `likely`, `warn`, `reasons`, `valueReason`.
- [ ] 테스트: 취향+가격 합산 순서, pricier 제외, ★2 제외, 취향 없음 → best만 할인 폭 순, 와인 취향 테스트 보너스, 3개 제한. 커밋.

### Task 7: 카메라

**Files:** `src/components/CameraCapture.tsx`, `src/components/CameraCapture.test.tsx`

- [ ] props `{ disabled: boolean; onCapture: (file: File) => void }`. 버튼 "카메라로 찍기" → getUserMedia → 비디오 + "찍기"/"닫기". 실패 → 안내 + `capture="environment"` 입력("카메라로 진열대 찍기").
- [ ] 테스트: mediaDevices 없음 → 대체 입력, 셔터 → onCapture(jpeg File) 후 트랙 stop, 언마운트 → stop. 커밋.

### Task 8: 화면·진입점

**Files:** `src/features/aisle/aisleSession.ts`, `src/features/aisle/AisleScanPage.tsx`, `src/features/aisle/AisleScanPage.test.tsx`, `src/App.tsx`, `src/features/home/HomePage.tsx`(+test), `src/features/scan/ScanPage.tsx`, `src/lib/analytics.ts`

- [ ] 테스트 먼저: 키 없음 안내; 코스트코 선택 + 갤러리 → 살 만한 술·배지; 매장 바꾸면 판정 갱신; 매장 선택 시 내가 본 가격 저장·지우기, 미선택 시 저장 안 함; 0개·가격 없음 안내; AI 오류 문구; track 인자.
- [ ] 화면 구현(스펙 5.1/5.10), 라우트 lazy, 홈 AI 도우미 4번째, 라벨 스캔 링크. 커밋.

### Task 9: E2E·문서

**Files:** `e2e/aisle-scan.spec.ts`, `README.md`, `docs/launch-checklist.md`

- [ ] E2E: Gemini 가로채기 → 코스트코 → 사진 → "살 만한 술", "% 싸요" → 요청 본문에 셀러 이름 없음.
- [ ] README "살 때"에 매대 스캔, 체크리스트 수치. 전체 검증 후 커밋.
