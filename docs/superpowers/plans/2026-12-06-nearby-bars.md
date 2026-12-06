# 주변 바 추천 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/bars` 화면에서 Kakao 장소 검색으로 반경 2km의 와인바·칵테일바·위스키바를 보여주고, 셀러 기록으로 계산한 취향 순서와 내 방문 기록("다시 갈 만한 곳")으로 정렬한다.

**Architecture:** 검색은 브라우저에서 Kakao Maps JS SDK `services` 라이브러리로 한다(서버 호출 0). 분류·병합·취향·방문 집계·목록 구성은 순수 함수로 두고 단위 테스트한다. 대상은 `places.ts`의 helper, `barTaste.ts`, `barVisits.ts`, `features/nearby/barList.ts`다. 방문 기록은 셀러 기록의 `place` 필드(jsonb, 마이그레이션 0012)에 바 스냅샷으로 저장한다.

**Tech Stack:** React 18 + TypeScript, React Router v6 (lazy route), Zustand, Tailwind v4, Kakao Maps JS SDK(services), Supabase/로컬 데이터 어댑터, Vitest + RTL(jsdom), Playwright.

**Spec:** `docs/superpowers/specs/2026-12-06-nearby-bars-design.md`

## Global Constraints

- **서버 호출 0**
  - 장소 검색은 브라우저의 `kakao.maps.services.Places#keywordSearch`로만 한다.
  - 키는 `VITE_KAKAO_MAP_KEY`(JavaScript 키)만 쓴다. REST 키는 쓰지 않는다.
- **SDK 로더**
  - `src/lib/kakao.ts` 하나만 둔다. URL에 `autoload=false`와 `libraries=services`를 붙인다.
  - `/stores`와 `/bars`가 같은 로더를 쓴다.
- **CSP**
  - `https://dapi.kakao.com`은 이미 허용돼 있다.
  - 다른 호스트가 필요하면 Kakao 1st-party 호스트만 `buildCsp`에 추가하고, `csp.test.ts`로 고정한다.
- **번들**
  - 초기 JS는 gzip 250KB 이하다(`npm run budget`).
  - `/bars`는 lazy route다.
  - `Layout`과 `HomePage`는 `src/lib/kakao.ts`, `src/lib/places.ts`, `src/components/KakaoMap.tsx`를 import하지 않는다.
- **TypeScript**: `erasableSyntaxOnly`(enum, namespace, parameter property 금지), `noUnusedLocals`, `noUnusedParameters`.
- **DB**
  - 변경은 `supabase/migrations/0012_cellar_place.sql`로만 한다.
  - `cellar_entries.place jsonb`는 nullable이고, 기존 RLS를 그대로 따른다.
- **19세 게이트**: `/bars`는 `Layout` 안쪽 라우트다.
- **위치 정보**
  - 사용자 현재 좌표는 Kakao 검색 요청 말고 어디로도 나가지 않는다. Supabase, Sentry, analytics, URL, localStorage, sessionStorage 모두 금지다.
  - 좌표는 모듈 메모리에만 둔다.
- **업종 필터**: `category_name`에 `술집`이 없는 장소는 표시하지도, 고를 수 있게 하지도 않는다.
- **AI**: 호출하지 않는다.
- **기존 동작 유지**
  - `/stores` 동작과 `src/features/stores/StoresPage.test.tsx`는 그대로 통과한다.
  - 셀러 기록 저장은 지금처럼 동작한다. `place`가 없는 기존 기록도 그대로 렌더된다.
- **지도 재생성 금지**: `KakaoMap`에 넘기는 `markers`, `center`, `onSelect`는 메모이즈된 참조여야 한다.
- **반경**: 기본 `2000`m, 넓히기 `5000`m.
- **문구**: 아래 문구는 그대로 쓴다.
  - 경고 배너: `🚗 음주 후엔 운전하지 마세요`
  - Kakao 키 없음: `지도 키가 설정되면 주변 바를 찾을 수 있어요`
  - 결과 0개
    - 2km일 때: `반경 2km에서 바를 찾지 못했어요`와 버튼 `5km로 넓혀 보기`
    - 5km일 때: `반경 5km에서 바를 찾지 못했어요`, 버튼 없음
  - 검색 실패: `주변 바를 불러오지 못했어요` (`ErrorState`, 버튼 `다시 시도`)
  - 취향 없음: `기록이 쌓이면 취향순으로 바뀌어요`
  - 섹션 제목: `⭐ 다시 갈 만한 곳`
  - 배지
    - 다시 갈 만한 곳: `⭐ 또 가고 싶은 곳 ★{평균}`
    - 그 밖에 가본 곳: `가본 곳 ★{평균}`
    - 평균은 소수 1자리다. 예: `가본 곳 ★3.0`
  - 방문 기록 줄: `내 기록: {술 이름} ★{평점}, …` (최대 3개)
  - 버튼: `카카오맵에서 보기`, `여기서 마셨어요`
  - 셀러 폼
    - 라벨 `어디서 마셨나요?`, 버튼 `바 찾기`, 칩 `📍 {바 이름}`
    - 칩 해제 버튼의 aria-label은 `장소 지우기`
  - 셀러 목록: `📍 {바 이름}`
  - 진입점
    - 홈 카드 `🍸 주변 바`, 보조 문구 `근처 와인·칵테일·위스키바`
    - `/stores` 링크 `마시러 갈 곳을 찾나요? → 주변 바`
    - 상세 화면 링크 `바에서 마시기`
  - 종류 라벨: wine `와인바`, cocktail `칵테일바`, whisky `위스키바`
  - 탭: `추천`, `와인바`, `칵테일바`, `위스키바`
  - 추천 이유
    - 형식: `💡 최근 기록에서 {목적어} 가장 즐겼어요 ({n}잔)`
    - 목적어: wine `와인을`, whisky `위스키·브랜디를`, cocktail `칵테일·진·럼 같은 스피릿을`
    - `{n}`은 1순위 종류 기록 중 가중치가 0보다 큰 기록의 수다.
- **analytics**
  - `bars_view`의 props는 `{ tab, count }`만 넣는다.
  - `bars_record_visit`의 props는 `{ kind }`만 넣는다.
  - 좌표, 장소 이름, Kakao id는 넣지 않는다.
- **카카오맵 링크**
  - `place_url`이 `^https?://place\.map\.kakao\.com/`일 때만 링크로 렌더한다(`target="_blank" rel="noreferrer"`).
  - 그 밖의 URL이면 링크 없이 이름만 보여준다.
- **"여기서 마셨어요"**: `navigate('/cellar', { state: { addPlace } })`로 이동한다. URL에는 장소를 넣지 않는다.

## 계획 단계 판단 (스펙과 다른 점)

각 항목의 "비용"은 판단이 틀렸을 때 고치는 비용이다.

1. **화면 폴더 이름**
   - 화면은 `src/features/nearby/NearbyBarsPage.tsx`에 둔다.
   - 스펙 5.5의 `features/bars/`는 기존 `features/bar/`(홈바)와 한 글자 차이라 헷갈린다. 라우트는 스펙대로 `/bars`다.
   - 비용: 폴더 이름 변경.
2. **`BarVisit.drinks` 형태**
   - `{ name, rating }[]`로 한다. 스펙 5.4의 `string[]` 대신 와이어프레임("네그로니 ★5")을 따른다.
   - 비용: 타입 한 줄.
3. **`KakaoMap` 위치**
   - `/stores`와 `/bars`가 같이 쓰므로 `src/components/KakaoMap.tsx`로 옮긴다.
4. **그 밖의 스피릿 상세**
   - 진·럼 같은 위스키·브랜디가 아닌 스피릿 상세에도 `바에서 마시기` → `/bars?kind=cocktail`을 넣는다. 스펙 5.3의 매핑과 맞춘 것이다.
   - 비용: 링크 하나 제거.
5. **셀러 폼 검색 결과의 종류**
   - `category_name`으로 못 정하면, 검색어에 `와인`, `칵테일`, `위스키`가 있을 때 그 종류로 정하고, 없으면 `cocktail`로 정한다.
6. **`bars_record_visit`를 보내는 시점**
   - 장소가 붙은 셀러 기록을 **저장할 때** 보낸다. 버튼 클릭 수가 아니라 실제 기록 수를 센다.
7. **장소 없는 기록 저장**
   - 장소가 없으면 `addCellarEntry`에 `place` 키 자체를 넣지 않는다.
   - 0012 적용 전의 DB에서도 장소 없는 기록 저장이 깨지지 않게 하려는 것이다.
8. **탭 전환과 URL**
   - 탭을 바꾸면 `?kind=`를 `replace`로 갱신한다. 추천 탭이면 `kind`를 지운다.
   - 뒤로 가기에 탭 기록이 쌓이지 않게 하려는 것이다.
9. **홈 카드 배치**
   - 기능 카드 그리드의 다섯 번째 카드로, `col-span-2`로 넣는다.

## Review Focus

1. **SDK 로드 실패 후 다시 시도**
   - 지금 로더는 실패한 promise를 영원히 캐시해서, "다시 시도"가 SDK를 다시 받지 못한다.
   - 기대: 다시 시도하면 SDK를 실제로 다시 받는다.
   - Task 2의 `loadKakao retries after a failed load`가 고정한다.
2. **DB `check` 제약의 NULL 통과**
   - 키가 빠지면 `place->>'kind' in (...)`나 정규식 검사가 NULL이 되고, CHECK는 NULL을 통과시킨다.
   - 기대: 키가 빠진 객체는 저장되지 않는다.
   - Task 1의 마이그레이션은 검사 전체를 `coalesce(..., false)`로 감싼다. SQL 테스트 인프라가 없으므로 리뷰 항목이다.
3. **0012 적용 전 배포**
   - 장소 없는 저장 요청에 `place` 키가 있으면, 컬럼이 없는 DB에서 **모든** 셀러 저장이 실패한다.
   - Task 7의 `saves without a place key when no place is chosen`이 고정한다.
4. **위치를 바꾸는 중에 늦게 도착한 응답**
   - 지역을 빠르게 바꿨을 때, 먼저 보낸 검색 결과가 나중에 도착해 최신 결과를 덮어쓰면 안 된다.
   - Task 6의 `ignores a stale search result after the center changes`가 고정한다.
5. **history state로 들어온 잘못된 장소**
   - `location.state.addPlace`가 형태가 틀렸거나(오래된 탭 등) 카카오 URL이 아니어도, 폼이 깨지거나 임의 URL이 링크되면 안 된다.
   - Task 1의 `isBarPlace` 테스트, Task 7의 `ignores a malformed addPlace state`, 셀러 목록의 비-Kakao URL 테스트가 고정한다.

---

### Task 1: 바 장소 데이터 모델과 마이그레이션

**Files:**
- Modify: `src/types/index.ts` (`CellarEntry` 근처)
- Create: `src/lib/barPlace.ts`, `src/lib/barPlace.test.ts`
- Create: `src/lib/data/local.test.ts`
- Create: `supabase/migrations/0012_cellar_place.sql`

**Interfaces:**
- Consumes: `SpiritCategory` (`src/types/index.ts`)
- Produces:
  ```ts
  // src/types/index.ts
  export type BarKind = 'wine' | 'cocktail' | 'whisky'
  export interface BarPlace {
    kakao_id: string; name: string; address: string
    lat: number; lng: number; kind: BarKind; place_url: string
  }
  // CellarEntry에 추가
  place?: BarPlace | null

  // src/lib/barPlace.ts (순수, SDK import 없음)
  export const BAR_KINDS: readonly BarKind[]               // ['wine', 'cocktail', 'whisky'] — 동점·폴백 순서
  export const BAR_KIND_LABEL: Record<BarKind, string>     // 와인바 / 칵테일바 / 위스키바
  export function parseBarKind(value: string | null): BarKind | null
  export function isKakaoPlaceUrl(url: unknown): url is string
  export function isBarPlace(value: unknown): value is BarPlace
  export function kindForSpiritCategory(category: SpiritCategory): BarKind  // whisky|brandy → 'whisky', 그 외 → 'cocktail'
  ```

- [ ] **Step 1: `src/lib/barPlace.test.ts`에 실패하는 테스트를 쓴다**
  - `parseBarKind`
    - `'wine'`, `'cocktail'`, `'whisky'`는 그대로 돌려준다.
    - `'beer'`, `''`, `null`은 `null`이다.
  - `isKakaoPlaceUrl`
    - `true`: `'https://place.map.kakao.com/12345'`, `'http://place.map.kakao.com/1'`
    - `false`: `'javascript:alert(1)'`, `'https://evil.example/place.map.kakao.com/'`, `'https://place.map.kakao.com.evil.example/1'`, `42`
  - `isBarPlace`
    - 유효한 픽스처는 `true`다: `{ kakao_id: '1', name: '바', address: '서울', lat: 37.5, lng: 127, kind: 'wine', place_url: 'https://place.map.kakao.com/1' }`.
    - 다음은 각각 `false`다.
      - `kakao_id` 누락, `name: ''`, `lat: '37.5'`(문자열), `lat: NaN`, `kind: 'beer'`
      - `place_url: 'https://example.com/1'`
      - `null`, `[]`
  - `kindForSpiritCategory`
    - `whisky`와 `brandy`는 `'whisky'`다.
    - `gin`, `rum`, `vodka`, `tequila`, `liqueur`, `soju_premium`, `other`는 `'cocktail'`이다.
- [ ] **Step 2: `src/lib/data/local.test.ts`에 실패하는 테스트를 쓴다** (`beforeEach`에서 `localStorage.clear()`, `local` 어댑터를 직접 import한다)
  - `addCellarEntry`에 `place`를 넣으면 `listCellarEntries()[0].place`가 같은 값이다(`toEqual`).
  - `place`를 넣지 않으면 저장된 객체에 `place` 키가 없다(`'place' in entry === false`).
- [ ] **Step 3: 테스트가 실패하는지 확인한다**
  - Run: `npx vitest run src/lib/barPlace.test.ts src/lib/data/local.test.ts`
  - Expected: FAIL. 모듈이나 타입이 없다는 에러다. 로컬 어댑터는 이미 객체를 펼쳐 저장하므로, local 테스트 중 일부는 처음부터 통과할 수 있다.
- [ ] **Step 4: 타입과 `src/lib/barPlace.ts`를 구현한다**
  - `isBarPlace`는 다음을 모두 확인한다.
    - 객체이고 배열이 아니다.
    - `kakao_id`와 `name`은 빈 문자열이 아닌 문자열이다. `address`는 문자열이다.
    - `lat`과 `lng`는 `Number.isFinite`를 통과한다.
    - `kind`는 `parseBarKind`로 판정되는 값이다.
    - `place_url`은 `isKakaoPlaceUrl`을 통과한다.
  - `isKakaoPlaceUrl`의 정규식은 `/^https?:\/\/place\.map\.kakao\.com\//`다.
- [ ] **Step 5: 마이그레이션 `supabase/migrations/0012_cellar_place.sql`을 쓴다** (아래 SQL 그대로)
  ```sql
  -- 셀러 기록에 마신 바(Kakao 장소 스냅샷)를 붙인다. 저장하는 좌표는 사용자 위치가 아니라 바의 위치다.
  alter table cellar_entries add column place jsonb;

  -- 형태 검사. CHECK는 결과가 NULL이면 통과하므로, 키 누락으로 생긴 NULL을 coalesce로 실패로 바꾼다.
  -- place_url 스킴 제한은 0008_image_url_scheme_guard와 같은 취지(저장형 XSS 방지).
  alter table cellar_entries
    add constraint cellar_entries_place_shape check (
      place is null or coalesce(
        jsonb_typeof(place) = 'object'
        and jsonb_typeof(place->'kakao_id') = 'string' and length(place->>'kakao_id') > 0
        and jsonb_typeof(place->'name') = 'string' and length(place->>'name') > 0
        and jsonb_typeof(place->'lat') = 'number'
        and jsonb_typeof(place->'lng') = 'number'
        and place->>'kind' in ('wine', 'cocktail', 'whisky')
        and place->>'place_url' ~ '^https?://place\.map\.kakao\.com/',
        false
      )
    );
  ```
- [ ] **Step 6: Supabase 어댑터를 확인한다**
  - `src/lib/data/supabase.ts`의 `listCellarEntries`와 `addCellarEntry`(103–120행)는 `select('*')`와 `insert({...entry, user_id})`를 쓴다. 따라서 코드 변경이 필요 없다.
  - 컬럼 목록을 명시한 곳이 있으면 거기에 `place`를 추가한다.
- [ ] **Step 7: 테스트와 타입 검사가 통과하는지 확인한다**
  - Run: `npx vitest run src/lib/barPlace.test.ts src/lib/data/local.test.ts && npx tsc -b`
  - Expected: PASS, 타입 오류 없음.
- [ ] **Step 8: 커밋한다**
  ```bash
  git add src/types/index.ts src/lib/barPlace.ts src/lib/barPlace.test.ts src/lib/data/local.test.ts supabase/migrations/0012_cellar_place.sql
  git commit -m "feat(bars): 셀러 기록의 바 장소 모델과 0012 마이그레이션"
  ```

### Task 2: 공용 Kakao SDK 로더와 마커형 지도

**Files:**
- Create: `src/lib/kakao.ts`, `src/lib/kakao.test.ts`
- Create: `src/components/KakaoMap.tsx`
- Delete: `src/features/stores/KakaoMap.tsx`
- Modify: `src/features/stores/StoresPage.tsx`

**Interfaces:**
- Produces:
  ```ts
  // src/lib/kakao.ts
  export interface KakaoPlaceDoc {
    id: string; place_name: string; category_name: string; phone: string
    address_name: string; road_address_name: string
    x: string; y: string            // x = 경도, y = 위도 (문자열)
    place_url: string; distance: string  // distance: m 단위 문자열, location 없으면 ''
  }
  export type KakaoStatus = 'OK' | 'ZERO_RESULT' | 'ERROR'
  export interface KakaoSearchOptions { location?: unknown; radius?: number; sort?: string }
  export interface KakaoPlaces {
    keywordSearch(keyword: string, cb: (docs: KakaoPlaceDoc[], status: KakaoStatus) => void, opts?: KakaoSearchOptions): void
  }
  export interface KakaoMaps {
    load(cb: () => void): void
    Map: new (el: HTMLElement, opts: unknown) => unknown
    LatLng: new (lat: number, lng: number) => unknown
    Marker: new (opts: unknown) => { setMap(map: unknown): void }
    event: { addListener(target: unknown, type: string, cb: () => void): void }
    services: {
      Places: new () => KakaoPlaces
      Status: { OK: 'OK'; ZERO_RESULT: 'ZERO_RESULT'; ERROR: 'ERROR' }
      SortBy: { ACCURACY: string; DISTANCE: string }
    }
  }
  // declare global { interface Window { kakao?: { maps: KakaoMaps } } }  — 기존 KakaoMap.tsx의 선언을 여기로 옮긴다
  export function getKakaoKey(): string | null          // 호출할 때마다 import.meta.env.VITE_KAKAO_MAP_KEY를 읽는다. 빈 문자열이면 null
  export function kakaoSdkUrl(appKey: string): string    // 아래 형식
  export function loadKakao(): Promise<KakaoMaps>        // 키 없음 → reject. 성공한 promise는 캐시. 실패하면 캐시를 비운다

  // src/components/KakaoMap.tsx
  export interface MapMarker { id: string; lat: number; lng: number; title: string }
  export default function KakaoMap(props: {
    markers: MapMarker[]; center: { lat: number; lng: number }; onSelect?: (id: string) => void
  }): JSX.Element
  ```
- `kakaoSdkUrl('k')`는 `https://dapi.kakao.com/v2/maps/sdk.js?appkey=k&autoload=false&libraries=services`를 돌려준다. 키는 `encodeURIComponent`로 감싼다.

- [ ] **Step 1: `src/lib/kakao.test.ts`에 실패하는 테스트를 쓴다**
  - 모듈 캐시 격리: 각 테스트에서 `vi.resetModules()` 후 `await import('./kakao')`로 가져온다.
  - `afterEach`에서 `document.head`의 script를 지우고, `delete window.kakao`, `vi.unstubAllEnvs()`를 한다.
  - `getKakaoKey returns null when the env key is empty`: `vi.stubEnv('VITE_KAKAO_MAP_KEY', '')`이면 `null`이다.
  - `kakaoSdkUrl encodes the key and asks for services`: `kakaoSdkUrl('a&b')`는 `'https://dapi.kakao.com/v2/maps/sdk.js?appkey=a%26b&autoload=false&libraries=services'`다.
  - `loadKakao rejects without a key and adds no script`: reject되고, `document.head.querySelectorAll('script').length === 0`이다.
  - `loadKakao adds one script and caches the result`
    - 키를 `'k'`로 stub하고 `loadKakao()`를 두 번 부른다. script는 1개이고 `src === kakaoSdkUrl('k')`다.
    - `window.kakao = { maps: { load: (cb) => cb(), ... } }`를 넣고 script의 `onload`를 발생시키면, 두 promise가 같은 `maps` 객체로 resolve된다.
  - `loadKakao retries after a failed load`
    - 첫 script의 `onerror`를 발생시키면 reject된다.
    - 다시 `loadKakao()`를 부르면 새 script가 붙는다(총 2개). 그 script의 `onload`로 resolve된다.
- [ ] **Step 2: 테스트가 실패하는지 확인한다**
  - Run: `npx vitest run src/lib/kakao.test.ts`
  - Expected: FAIL (모듈 없음).
- [ ] **Step 3: `src/lib/kakao.ts`를 구현한다**
  - 기존 `src/features/stores/KakaoMap.tsx`의 `loadSdk`를 옮긴 것이다.
  - 차이점은 세 가지다: `libraries=services`를 붙인다, 키를 인코딩한다, `onerror`이거나 `window.kakao`가 없으면 캐시를 `null`로 되돌린다.
- [ ] **Step 4: `src/components/KakaoMap.tsx`로 옮기고 일반화한다**
  - 동작은 지금과 같다: `level: 6`, 마커마다 `Marker`를 만들고, 클릭하면 `onSelect(marker.id)`.
  - 로더는 `loadKakao()`를 쓴다. 키가 없으면 아무것도 하지 않는다.
  - effect deps는 `[markers, center, onSelect]`다.
  - 기존 `src/features/stores/KakaoMap.tsx`를 지운다.
  - `grep -rn "stores/KakaoMap" src`의 결과가 0건이어야 한다.
- [ ] **Step 5: `StoresPage`를 새 지도에 맞춘다**
  - `const markers = useMemo(() => sorted.map(({ store }) => ({ id: store.id, lat: store.lat, lng: store.lng, title: store.name })), [sorted])`를 만들고 `<KakaoMap markers={markers} … />`에 넘긴다.
  - `sortedStores`가 더 쓰이지 않으면 지운다.
  - `hasMapKey`는 `getKakaoKey() !== null`이다.
- [ ] **Step 6: 테스트·타입·번들을 확인한다**
  - Run: `npx vitest run src/lib/kakao.test.ts src/features/stores && npx tsc -b`
  - Expected: PASS. 기존 `StoresPage.test.tsx`를 수정하지 않고 통과한다.
- [ ] **Step 7: 커밋한다**
  ```bash
  git add src/lib/kakao.ts src/lib/kakao.test.ts src/components/KakaoMap.tsx src/features/stores/StoresPage.tsx
  git rm src/features/stores/KakaoMap.tsx
  git commit -m "refactor(map): Kakao SDK 로더를 공용 모듈로 분리하고 지도를 마커형으로 일반화"
  ```

### Task 3: Kakao 장소 검색 (`src/lib/places.ts`)

**Files:**
- Create: `src/lib/places.ts`, `src/lib/places.test.ts`

**Interfaces:**
- Consumes
  - Task 2: `loadKakao`, `KakaoPlaceDoc`, `KakaoStatus`
  - Task 1: `BarKind`, `BarPlace`, `BAR_KINDS`
  - `distanceKm` (`src/lib/geo.ts`)
- Produces:
  ```ts
  export interface NearbyBar extends BarPlace { phone: string; distanceM: number | null }
  export class PlacesError extends Error {}   // this.name = 'PlacesError' (parameter property 금지)
  export const BAR_KEYWORDS: Record<BarKind, string>   // { wine: '와인바', cocktail: '칵테일바', whisky: '위스키바' }
  export function isBarCategory(categoryName: string): boolean
  export function kindFromCategory(categoryName: string): BarKind | null
  export function kindFromQuery(query: string): BarKind
  export function toNearbyBar(doc: KakaoPlaceDoc, fallbackKind: BarKind, center: { lat: number; lng: number } | null): NearbyBar
  export function mergeKeywordResults(groups: { kind: BarKind; docs: KakaoPlaceDoc[] }[], center: { lat: number; lng: number }): NearbyBar[]
  export function toBarPlace(bar: NearbyBar): BarPlace
  export function searchNearbyBars(center: { lat: number; lng: number }, radiusM: number): Promise<NearbyBar[]>
  export function searchBarsByKeyword(query: string, center: { lat: number; lng: number } | null): Promise<NearbyBar[]>
  ```
- **규칙**
  - `isBarCategory`: `category_name`에 `술집`이 들어 있다.
  - `kindFromCategory`: `' > '`로 나눈 **마지막** 단계에 `와인`이 있으면 `wine`, `칵테일`이면 `cocktail`, `위스키`면 `whisky`, 셋 다 없으면 `null`.
  - `kindFromQuery`: 검색어에 `와인`, `칵테일`, `위스키`가 있으면 그 종류, 없으면 `cocktail`.
  - `toNearbyBar`
    - `name`은 `place_name`이다.
    - `address`는 `road_address_name`이 비어 있지 않으면 그것을, 비어 있으면 `address_name`을 쓴다.
    - `lat`은 `Number(y)`, `lng`는 `Number(x)`다.
    - `kind`는 `kindFromCategory(category_name) ?? fallbackKind`다.
    - `distanceM`은 `distance`가 유한한 숫자 문자열이면 그 값이다. 아니면 `center`가 있을 때 `Math.round(distanceKm(...) * 1000)`, 없을 때 `null`이다.
  - `mergeKeywordResults`
    - 그룹을 `BAR_KINDS` 순서로 정렬한 뒤 순회한다. 입력 순서와 상관없이 와인 → 칵테일 → 위스키다.
    - `isBarCategory`가 거짓인 문서와, 좌표가 유한하지 않은 문서는 버린다.
    - 같은 `id`는 처음 걸린 것만 남긴다. 이때 종류는 카테고리 판정이 우선이고, 판정할 수 없으면 그 그룹의 종류다.
    - 결과는 `distanceM` 오름차순이다.
  - `searchNearbyBars`
    - `loadKakao()`가 reject되면 `PlacesError`로 감싼다.
    - `new maps.services.Places()`로 `BAR_KEYWORDS` 세 개를 **병렬로** 검색한다. 옵션은 `{ location: new maps.LatLng(lat, lng), radius: radiusM, sort: maps.services.SortBy.DISTANCE }`다.
    - 상태가 `OK`면 문서들, `ZERO_RESULT`면 `[]`, 그 밖이면 `PlacesError`다.
    - 결과는 `mergeKeywordResults`로 합친다.
  - `searchBarsByKeyword`
    - 검색어를 trim한 결과가 빈 문자열이면, `loadKakao`를 부르지 않고 `[]`를 돌려준다.
    - 옵션은 `center`가 있으면 `{ location, sort: DISTANCE }`, 없으면 `{}`다.
    - `isBarCategory`로 거르고, `toNearbyBar(doc, kindFromQuery(query), center)`로 변환한다. 순서는 Kakao가 준 그대로다.
    - 실패 처리는 `searchNearbyBars`와 같다.
  - `toBarPlace`: `BarPlace`의 키 7개만 담은 새 객체를 돌려준다(`phone`, `distanceM` 제외).

- [ ] **Step 1: `src/lib/places.test.ts`에 실패하는 테스트를 쓴다**
  - 픽스처는 실제 형식의 `category_name`을 쓴다: `'음식점 > 술집 > 와인바'`, `'음식점 > 술집 > 칵테일바'`, `'음식점 > 술집 > 위스키바'`, `'음식점 > 술집 > 바'`, `'음식점 > 카페 > 커피전문점'`.
  - `isBarCategory`
    - `'음식점 > 술집 > 와인바'`는 `true`다.
    - `'음식점 > 카페 > 커피전문점'`과 `'음식점 > 한식'`은 `false`다.
  - `kindFromCategory`
    - 와인바, 칵테일바, 위스키바 문자열은 각각 `wine`, `cocktail`, `whisky`다.
    - `'음식점 > 술집 > 바'`는 `null`이다.
    - `'음식점 > 와인 > 술집'`도 `null`이다. 마지막 단계만 보기 때문이다.
  - `kindFromQuery`: `'을지로 와인'`은 `wine`, `'바 텐더'`는 `cocktail`이다.
  - `mergeKeywordResults`
    - `drops non-bar places`: 와인바 키워드로 걸린 카페 문서는 빠진다.
    - `merges the same id and keeps the first keyword kind`
      - 같은 id, `'… > 술집 > 바'` 문서가 cocktail 그룹과 wine 그룹에 있다. 그룹은 이 순서로 넘긴다.
      - 결과는 1개이고 `kind === 'wine'`이다.
    - `category wins over keyword`: `'… > 술집 > 칵테일바'` 문서가 wine 그룹에 있으면 `kind === 'cocktail'`이다.
    - `uses distance when present, otherwise computes it`
      - `distance: '350'`이면 `350`이다.
      - `distance: ''`이면 center 기준 `Math.round(distanceKm(...) * 1000)`과 같다.
    - `sorts by distance` (오름차순)
    - `falls back to the lot-number address`: `road_address_name: ''`이면 `address === address_name`이다.
  - `searchNearbyBars`
    - `vi.mock('./kakao')`로 `loadKakao`가 가짜 `maps`를 resolve하게 한다.
    - 가짜 `Places.keywordSearch`는 키워드별 픽스처로 콜백한다. `SortBy.DISTANCE`는 `'distance'`, `LatLng`는 `{ lat, lng }`를 만든다.
    - `searches the three keywords within the radius`
      - 호출 키워드는 `['와인바', '칵테일바', '위스키바']`다(순서 무관 집합).
      - 각 호출 옵션은 `radius === 2000`, `sort === 'distance'`다.
    - `treats ZERO_RESULT as empty`: 한 키워드가 `ZERO_RESULT`여도 나머지 결과는 반환된다.
    - `rejects with PlacesError on ERROR`
    - `rejects with PlacesError when the SDK fails to load`
  - `searchBarsByKeyword`
    - `''`나 `'  '`이면 `[]`이고 `loadKakao`를 부르지 않는다.
    - `center === null`이면 옵션에 `location`이 없다.
    - 카페 문서는 빠진다.
    - `'을지로 와인'` 검색에서 `'… > 술집 > 바'` 문서는 `kind === 'wine'`이다.
  - `toBarPlace`: 결과의 키를 정렬하면 `['address', 'kakao_id', 'kind', 'lat', 'lng', 'name', 'place_url']`이다.
- [ ] **Step 2: 테스트가 실패하는지 확인한다**
  - Run: `npx vitest run src/lib/places.test.ts`
  - Expected: FAIL (모듈 없음).
- [ ] **Step 3: 위 규칙대로 `src/lib/places.ts`를 구현한다**
  - SDK 콜백은 키워드마다 `Promise`로 감싸는 작은 함수 하나로 처리한다.
- [ ] **Step 4: 테스트와 타입 검사가 통과하는지 확인한다**
  - Run: `npx vitest run src/lib/places.test.ts && npx tsc -b`
  - Expected: PASS.
- [ ] **Step 5: 커밋한다**
  ```bash
  git add src/lib/places.ts src/lib/places.test.ts
  git commit -m "feat(bars): Kakao 장소 검색 — 술집 필터, 종류 판정, 키워드 병합"
  ```

### Task 4: 취향 순서 (`src/lib/barTaste.ts`)

**Files:**
- Create: `src/lib/barTaste.ts`, `src/lib/barTaste.test.ts`

**Interfaces:**
- Consumes
  - `CellarEntry`, `Spirit`, `Cocktail`, `BarKind`
  - Task 1: `BAR_KINDS`, `kindForSpiritCategory`
- Produces:
  ```ts
  export interface BarTaste { order: BarKind[]; reason: string }
  export const TASTE_WINDOW = 30
  export function entryBarKind(entry: CellarEntry, spiritById: Map<string, Spirit>, cocktailIds: Set<string>): BarKind | null
  export function computeBarTaste(entries: CellarEntry[], spirits: Spirit[], cocktails: Cocktail[]): BarTaste | null
  ```
- **규칙**
  - `entryBarKind`는 다음 순서로 판정한다.
    1. `wine_id`가 있으면 `'wine'`.
    2. `spirit_id`가 있으면, 목록에 있을 때 `kindForSpiritCategory(category)`, 없을 때 `null`.
    3. `cocktail_id`가 있으면, 목록에 있을 때 `'cocktail'`, 없을 때 `null`.
    4. 빈 문자열이 아닌 `custom_wine_name`이 있으면 `'wine'`.
    5. 그 밖에는 `null`.
  - **집계 범위**: `drank_at` 내림차순으로 정렬한 **복사본**의 앞 `TASTE_WINDOW`개를 본다.
  - **가중치**: 평점 4 이상은 `2`, `3`은 `1`, 2 이하는 `0`이다.
  - **결과**
    - 가중치 합이 0이면 `null`이다.
    - `order`에는 세 종류가 모두 들어간다. 가중치 내림차순이고, 동점이면 `BAR_KINDS` 순서다.
    - `reason`은 `최근 기록에서 {목적어} 가장 즐겼어요 ({n}잔)`이다. 목적어와 `{n}`의 정의는 Global Constraints를 따른다. 이 문자열에는 `💡`가 없고, 화면이 앞에 붙인다.

- [ ] **Step 1: `src/lib/barTaste.test.ts`에 실패하는 테스트를 쓴다** (스피릿·칵테일 픽스처는 테스트 안에서 최소 필드로 만든다)
  - `returns null for no entries`
  - `returns null when every recent entry is rated 2 or lower`
  - `orders kinds by weight`
    - 기록: 위스키 스피릿 ★5 두 개, 와인 ★5 하나, 칵테일 ★3 하나.
    - `order`는 `['whisky', 'wine', 'cocktail']`이다.
    - `reason`은 `'최근 기록에서 위스키·브랜디를 가장 즐겼어요 (2잔)'`이다.
  - `breaks ties wine → cocktail → whisky`
    - 기록: 와인, 칵테일, 위스키 각각 ★5 하나씩.
    - `order`는 `['wine', 'cocktail', 'whisky']`이다.
    - `reason`은 `'최근 기록에서 와인을 가장 즐겼어요 (1잔)'`이다.
  - `counts gin and cocktails as cocktail`
    - 기록: 진 스피릿 ★4, 칵테일 ★4.
    - `order[0]`은 `'cocktail'`이다.
    - `reason`은 `'최근 기록에서 칵테일·진·럼 같은 스피릿을 가장 즐겼어요 (2잔)'`이다.
  - `counts brandy as whisky` (브랜디 ★5 하나면 `order[0] === 'whisky'`)
  - `counts custom_wine_name as wine`
  - `skips spirits and cocktails missing from the lists`: 목록에 없는 `spirit_id` ★5 하나만 있으면 `null`이다.
  - `only looks at the 30 most recent`
    - 기록: `drank_at: '2020-01-01'`인 위스키 ★5 하나를 배열 **맨 앞에** 둔다. 그 뒤에 `'2026-11-01'`인 칵테일 ★3 30개를 둔다.
    - `order`는 `['cocktail', 'wine', 'whisky']`이다.
  - `reason counts only weighted entries of the top kind`: 위스키 ★5, ★5, ★2이면 `(2잔)`이다.
- [ ] **Step 2: 테스트가 실패하는지 확인한다**
  - Run: `npx vitest run src/lib/barTaste.test.ts`
  - Expected: FAIL.
- [ ] **Step 3: 위 규칙대로 `src/lib/barTaste.ts`를 구현한다**
- [ ] **Step 4: 테스트가 통과하는지 확인한다**
  - Run: `npx vitest run src/lib/barTaste.test.ts && npx tsc -b`
  - Expected: PASS.
- [ ] **Step 5: 커밋한다**
  ```bash
  git add src/lib/barTaste.ts src/lib/barTaste.test.ts
  git commit -m "feat(bars): 셀러 기록 기반 바 종류 취향 순서"
  ```

### Task 5: 방문 집계와 목록 구성

**Files:**
- Create: `src/lib/barVisits.ts`, `src/lib/barVisits.test.ts`
- Create: `src/features/nearby/barList.ts`, `src/features/nearby/barList.test.ts`

**Interfaces:**
- Consumes
  - Task 1: `BarPlace`, `BarKind`, `isBarPlace`, `CellarEntry`
  - Task 3: `NearbyBar`, `toBarPlace`
  - Task 4: `BarTaste`
  - `distanceKm` (geo)
- Produces:
  ```ts
  // src/lib/barVisits.ts
  export interface VisitDrink { name: string; rating: number }
  export interface BarVisit { place: BarPlace; avgRating: number; count: number; drinks: VisitDrink[] }
  export const REVISIT_MIN_AVG = 4
  export function groupVisits(entries: CellarEntry[], nameOf: (entry: CellarEntry) => string | null): BarVisit[]
  export function isRevisit(visit: BarVisit): boolean

  // src/features/nearby/barList.ts
  export type BarTab = 'recommend' | BarKind
  export interface BarListItem { id: string; place: BarPlace; phone: string | null; distanceM: number; visit: BarVisit | null }
  export interface BarSections { revisit: BarListItem[]; rest: BarListItem[] }
  export function buildBarSections(args: {
    tab: BarTab; results: NearbyBar[]; visits: BarVisit[]
    center: { lat: number; lng: number }; radiusM: number; taste: BarTaste | null
  }): BarSections
  export function visitedList(visits: BarVisit[], center: { lat: number; lng: number }): BarListItem[]
  ```
- **규칙**
  - `groupVisits`
    - `isBarPlace(entry.place)`를 통과한 기록만 `kakao_id`로 묶는다.
    - `place`는 그 바의 가장 최근(`drank_at`) 기록의 스냅샷이다.
    - `avgRating`은 평점의 산술 평균, `count`는 기록 수다.
    - `drinks`는 최근 것부터 최대 3개다. `nameOf`가 `null`인 기록은 `drinks`에서만 뺀다(평균과 count에는 넣는다).
    - 결과는 최근 방문 순이다.
  - `isRevisit`: `count >= 1 && avgRating >= REVISIT_MIN_AVG`.
  - `buildBarSections`
    - **항목 만들기**
      - Kakao 결과로 항목을 만든다: `id = kakao_id`, `place = toBarPlace(r)`, `phone = r.phone || null`. `distanceM`은 `r.distanceM`이고, null이면 center에서 계산한다. `visit`은 같은 id의 방문이다.
      - 결과에 없는 방문은 center에서 `radiusM` 안이면 항목으로 넣는다: `place = visit.place`, `phone = null`, 거리는 저장된 좌표로 계산한다.
      - 거리는 m 단위 정수로 반올림한다.
    - **`recommend` 탭**
      - `revisit`은 `visit`이 있고 `isRevisit`인 항목이다. 거리 오름차순이다.
      - `rest`는 나머지 항목이다(⭐ 바는 중복으로 넣지 않는다).
      - `rest`의 정렬 키는 (`taste.order.indexOf(kind)`, 거리)다. `taste`가 null이면 거리만 본다.
    - **종류 탭**
      - `revisit`은 `[]`다.
      - `rest`는 `place.kind === tab`인 항목만 거리순으로 담는다. 방문이 붙은 항목은 그대로 유지해서 배지에 쓴다.
  - `visitedList`
    - 반경과 상관없이 모든 방문을 항목으로 만든다(`phone: null`, 거리는 저장된 좌표로 계산).
    - 거리 오름차순이다.

- [ ] **Step 1: `src/lib/barVisits.test.ts`에 실패하는 테스트를 쓴다**
  - `groups entries by kakao_id`: 같은 id의 ★5와 ★4 → `avgRating 4.5`, `count 2`. `drinks[0]`은 최근 기록이다.
  - `uses the latest snapshot`: 예전 기록의 이름이 `'옛 이름'`, 최근 기록의 이름이 `'새 이름'`이면 `place.name === '새 이름'`이다.
  - `caps drinks at 3 and skips unnamed`
    - 같은 바 기록 5개 중 하나는 `nameOf`가 null이다.
    - `drinks.length === 3`이고, 이름 없는 항목은 없다. `count`는 5다.
  - `ignores entries without a valid place`: `place` 없음, `place: null`, `lat: '37'`인 place는 모두 무시한다.
  - `isRevisit`
    - 기록 1개 ★5는 `true`, 평균 4.0은 `true`다.
    - 평균 3.9는 `false`다. 예: ★4 ★4 ★4 ★4 ★4 ★4 ★4 ★4 ★4 ★3의 평균은 3.9다.
- [ ] **Step 2: `src/features/nearby/barList.test.ts`에 실패하는 테스트를 쓴다**
  - 기본값: center는 `{ lat: 37.5, lng: 127.0 }`, `radiusM`은 `2000`이다.
  - `recommend: a revisit bar from results appears only in the revisit section`
  - `recommend: a revisit bar missing from results but inside the radius is shown from its snapshot` (`phone === null`, 거리는 저장된 좌표 기준)
  - `recommend: a visited bar outside the radius is omitted` (예: 약 10km 떨어진 좌표)
  - `recommend: rest follows taste order, then distance`
    - taste `order`는 `['whisky', 'wine', 'cocktail']`이다.
    - 900m 위스키바가 100m 와인바보다 앞에 온다.
  - `recommend: no taste → distance only`
  - `kind tab: only that kind, no revisit section, visit kept for badges`
    - `tab: 'cocktail'`이면 다른 종류는 없고 `revisit`은 `[]`다.
    - 평균 ★3인 방문이 붙은 결과도 `visit`이 유지된다.
    - 반경 안의 스냅샷 전용 칵테일바도 들어 있다.
  - `kind tab: snapshot-only bars use their stored kind`
  - `visitedList includes far bars sorted by distance`
- [ ] **Step 3: 테스트가 실패하는지 확인한다**
  - Run: `npx vitest run src/lib/barVisits.test.ts src/features/nearby/barList.test.ts`
  - Expected: FAIL.
- [ ] **Step 4: 위 규칙대로 두 모듈을 구현한다**
- [ ] **Step 5: 테스트가 통과하는지 확인한다**
  - Run: `npx vitest run src/lib/barVisits.test.ts src/features/nearby/barList.test.ts && npx tsc -b`
  - Expected: PASS.
- [ ] **Step 6: 커밋한다**
  ```bash
  git add src/lib/barVisits.ts src/lib/barVisits.test.ts src/features/nearby/barList.ts src/features/nearby/barList.test.ts
  git commit -m "feat(bars): 방문 기록 집계와 탭별 바 목록 구성"
  ```

### Task 6: `/bars` 화면, 라우트, analytics

**Files:**
- Create: `src/features/nearby/NearbyBarsPage.tsx`, `src/features/nearby/BarCard.tsx`, `src/features/nearby/NearbyBarsPage.test.tsx`
- Modify: `src/lib/cellar.ts` (+ `src/lib/cellar.test.ts`): `entryDisplayName` 추가
- Modify: `src/App.tsx`: lazy import를 추가하고, `/stores` 옆에 `<Route path="/bars" element={<NearbyBarsPage />} />`를 넣는다.
- Modify: `src/lib/analytics.ts`: `AnalyticsEvent`에 `'bars_view' | 'bars_record_visit'`를 추가한다.

**Interfaces:**
- Consumes
  - Task 1: `parseBarKind`, `BAR_KIND_LABEL`, `isKakaoPlaceUrl`
  - Task 2: `getKakaoKey`, `KakaoMap`, `MapMarker`
  - Task 3: `searchNearbyBars`, `toBarPlace`
  - Task 4: `computeBarTaste`
  - Task 5: `groupVisits`, `isRevisit`, `buildBarSections`, `visitedList`, `BarTab`, `BarListItem`
  - `getCurrentPosition`, `SEOUL_REGIONS`, `formatDistance` (geo)
  - `data.listCellarEntries`, `useWineStore`, `useBarStore`, `track`
- Produces:
  ```ts
  // src/lib/cellar.ts
  export function entryDisplayName(entry: CellarEntry, wineById: Map<string, Wine>, spiritById: Map<string, Spirit>, cocktailById: Map<string, Cocktail>): string | null
  // 와인 → 스피릿 → 칵테일 name_ko 순서, 셋 다 없으면 custom_wine_name. 지금 CellarList 안의 displayName 계산과 같다.

  // src/features/nearby/NearbyBarsPage.tsx
  export default function NearbyBarsPage(): JSX.Element
  // src/features/nearby/BarCard.tsx
  export default function BarCard(props: {
    item: BarListItem; selected: boolean; showVisitDrinks: boolean; onRecordVisit: (item: BarListItem) => void
  }): JSX.Element
  ```
- **화면 동작** (문구는 Global Constraints를 그대로 쓴다)
  - **레이아웃**
    - 제목은 `주변 바`이고, 바로 아래에 경고 배너가 있다.
    - 위치 처리는 `StoresPage`와 같다. `getCurrentPosition()`이 실패하면 `<select id="region">`를 보여준다. 라벨은 `위치 권한이 꺼져 있어요 — 지역을 선택하세요`, 옵션은 `SEOUL_REGIONS`다.
    - `center`는 `pos ?? SEOUL_REGIONS[region]`이다.
  - **탭**
    - `role="tablist"` 안에 `role="tab"` 버튼 4개를 두고 `aria-selected`를 단다.
    - 초기 탭은 `parseBarKind(params.get('kind')) ?? 'recommend'`다.
    - 탭을 클릭하면 `setParams(..., { replace: true })`를 부른다. 추천 탭이면 `kind`를 지운다.
  - **데이터 로드**: 마운트할 때 `data.listCellarEntries()`, `useWineStore.load()`, `useBarStore.load()`를 부른다.
    - 방문 목록은 `groupVisits(entries, e => entryDisplayName(e, …))`로 만든다.
    - 취향은 `computeBarTaste(entries, spirits, cocktails)`로 계산한다.
  - **검색**
    - `getCurrentPosition()`이 끝나기 전에는 검색하지 않는다(`posResolved` 플래그). 기본 지역으로 한 번 검색한 결과가 잠깐 보이거나 Kakao 호출이 낭비되지 않게 하려는 것이다.
    - 키가 있으면 `center`나 `radiusM`이 바뀔 때, 그리고 다시 시도할 때 `searchNearbyBars(center, radiusM)`를 부른다.
    - effect cleanup의 `cancelled` 플래그로 늦게 도착한 응답을 버린다.
    - 반경은 `2000`에서 시작한다. `5km로 넓혀 보기`를 누르면 `5000`이 된다.
  - **화면 상태**
    - 키 없음
      - `지도 키가 설정되면 주변 바를 찾을 수 있어요` 안내와 함께 `visitedList(visits, center)`를 카드로 보여준다.
      - 방문도 없으면 `Empty`로 `가본 바가 아직 없어요`를 보여준다.
      - 검색하지 않고, 지도도 렌더하지 않는다.
    - 로딩: `ListSkeleton`
    - 실패: `ErrorState message="주변 바를 불러오지 못했어요" onRetry`
    - 결과 0개: `revisit`과 `rest`의 항목이 모두 0개일 때다.
  - **목록**
    - 추천 탭에 ⭐ 항목이 있으면 `⭐ 다시 갈 만한 곳` 제목 아래 `revisit`을 그린다. 이때 `showVisitDrinks`는 `true`다.
    - 그다음 `rest`를 그린다.
    - 추천 탭에서 취향이 있으면 `rest` 위에 `💡 {reason}`을 보여준다. 취향이 null이면 `기록이 쌓이면 취향순으로 바뀌어요`를 보여준다.
  - **지도**
    - 키가 있고 항목이 있으면 `<KakaoMap>`을 그린다.
    - `markers`는 `useMemo`로 (`revisit` + `rest`)에서 만든다.
    - `onSelect`는 `useCallback`이다. `selectedId`를 바꾸고 `document.getElementById('bar-' + id)?.scrollIntoView?.({ behavior: 'smooth', block: 'center' })`를 부른다.
  - **`BarCard`**
    - 루트 `id`는 `bar-{id}`다. `selected`면 강조 테두리를 단다.
    - 이름, `formatDistance(distanceM / 1000)`, `BAR_KIND_LABEL[kind]`, 주소, 전화(있을 때만)를 보여준다.
    - 방문 배지
      - `isRevisit`이면 `⭐ 또 가고 싶은 곳 ★x.x`, 그 밖의 방문이면 `가본 곳 ★x.x`.
      - `showVisitDrinks`면 `내 기록: …` 줄을 보여준다.
    - `카카오맵에서 보기`는 `isKakaoPlaceUrl`일 때만 `<a target="_blank" rel="noreferrer">`로 그린다.
    - `여기서 마셨어요` 버튼은 `navigate('/cellar', { state: { addPlace: item.place } })`를 부른다.
  - **analytics**
    - 검색이 끝나 결과를 그릴 때, 탭이나 결과 수가 바뀔 때마다 `track('bars_view', { tab, count })`를 보낸다. `count`는 `revisit.length + rest.length`다.
    - 키가 없을 때는 보내지 않는다.

- [ ] **Step 1: `src/lib/cellar.test.ts`에 `entryDisplayName` 테스트를 추가한다**
  - 와인 id가 있으면 와인 `name_ko`다.
  - 스피릿만 있으면 스피릿 `name_ko`다.
  - 목록에 없는 id와 `custom_wine_name: '직접 입력'`이 있으면 `'직접 입력'`이다.
  - 아무것도 없으면 `null`이다.
- [ ] **Step 2: `src/features/nearby/NearbyBarsPage.test.tsx`에 실패하는 테스트를 쓴다**
  - **공통 준비**
    - `vi.mock('../../lib/places', …)`: `searchNearbyBars`를 `vi.fn`으로 두고, `toBarPlace`는 실제 구현을 쓴다(`vi.importActual`).
    - `vi.mock('../../lib/analytics', () => ({ track: vi.fn() }))`
    - `vi.mock('../../components/KakaoMap', () => ({ default: (p) => <div data-testid="map" data-count={p.markers.length} /> }))`
    - `vi.stubEnv('VITE_KAKAO_MAP_KEY', 'test')`
    - `vi.stubGlobal('navigator', { ...navigator, geolocation: undefined })`: 지역 폴백을 쓰게 한다. 기본 center는 `SEOUL_REGIONS[0]`이다.
    - `useBarStore.setState({ spirits, cocktails, loaded: true, error: null })`, `useWineStore.setState({ wines: [], loaded: true })`: `load()`는 `loaded`면 아무것도 하지 않는다.
    - 셀러 기록은 `localStorage.setItem('winemate.cellar', JSON.stringify([...]))`로 넣는다(로컬 모드).
    - 렌더는 `MemoryRouter`와 `Routes`로 한다. `/bars`는 페이지, `/cellar`는 `useLocation().state`를 `JSON.stringify`해 `<pre data-testid="state">`로 보여주는 프로브다.
  - **테스트**
    - `shows the drink-driving notice`
    - `without a Kakao key shows the notice and visited bars, and never searches`
      - `vi.stubEnv('VITE_KAKAO_MAP_KEY', '')`, place가 붙은 기록 `'테스트 와인바'`.
      - 안내 문구와 `'테스트 와인바'`가 보인다.
      - `searchNearbyBars`가 호출되지 않는다. `queryByTestId('map')`이 null이다.
    - `recommend tab shows the revisit section first, then taste order with a reason`
      - 결과: 와인바 A 100m, 위스키바 B 900m, 칵테일바 C 300m.
      - 기록: 위스키 스피릿 ★5 두 개(장소 없음), C에서 마신 칵테일 ★5.
      - `⭐ 다시 갈 만한 곳` 아래에 C가 있다.
      - `💡 최근 기록에서 위스키·브랜디를 가장 즐겼어요 (2잔)`이 보인다.
      - 나머지 목록 순서는 B → A이고, C는 한 번만 나온다.
    - `?kind=whisky preselects the whisky tab and shows only whisky bars`
      - `위스키바` 탭이 `aria-selected="true"`다.
      - A와 C는 없다.
    - `?kind=beer falls back to recommend`
    - `zero results offers 5km and searches with 5000`
      - 첫 결과가 `[]`이면 `반경 2km에서 바를 찾지 못했어요`가 보인다.
      - `5km로 넓혀 보기`를 클릭하면 마지막 호출 인자가 `(center, 5000)`이다.
    - `search failure shows retry and searches again`
      - 첫 호출이 reject되면 `주변 바를 불러오지 못했어요`가 보인다.
      - `다시 시도`를 클릭하면 호출 수가 2다.
    - `여기서 마셨어요 navigates to /cellar with the place in history state`: 프로브의 `state.addPlace`가 `toBarPlace(A)`와 같다(`toEqual`). 키는 7개다.
    - `카카오맵에서 보기 is a link only for kakao place urls`
      - `place_url: 'https://evil.example/x'`인 결과의 카드에는 링크가 없다.
      - 정상 결과의 링크는 `href`가 `place_url`이고 `rel="noreferrer"`다.
    - `ignores a stale search result after the center changes`
      - 첫 호출은 직접 제어하는 deferred promise다.
      - 지역 select를 `SEOUL_REGIONS[1]`로 바꾸면 두 번째 호출이 `[B]`로 resolve된다.
      - 그다음 첫 promise를 `[A]`로 resolve해도 A는 보이지 않고 B는 보인다.
    - `tracks bars_view with only tab and count`
      - `track`이 `('bars_view', { tab: 'recommend', count: 3 })`로 호출된다.
      - 그 props의 키는 정확히 `['count', 'tab']`이다.
    - `no taste shows the hint`: 기록이 없으면 `기록이 쌓이면 취향순으로 바뀌어요`가 보인다.
- [ ] **Step 3: 테스트가 실패하는지 확인한다**
  - Run: `npx vitest run src/lib/cellar.test.ts src/features/nearby/NearbyBarsPage.test.tsx`
  - Expected: FAIL.
- [ ] **Step 4: `entryDisplayName`, `BarCard`, `NearbyBarsPage`를 구현하고, 라우트와 analytics 이벤트를 추가한다**
- [ ] **Step 5: 테스트·타입·번들을 확인한다**
  - Run: `npx vitest run && npx tsc -b && npx vite build && npm run budget`
  - Expected
    - 전체 PASS.
    - 예산 통과(초기 JS gzip ≤ 250KB).
    - `places`와 `kakao`가 초기 청크에 없다. `dist/assets`의 entry 청크에서 `'와인바'`와 `dapi.kakao.com/v2/maps/sdk.js`를 grep한 결과가 0건이다.
- [ ] **Step 6: 커밋한다**
  ```bash
  git add src/features/nearby src/lib/cellar.ts src/lib/cellar.test.ts src/App.tsx src/lib/analytics.ts
  git commit -m "feat(bars): /bars 주변 바 화면 — 탭, 취향 순서, 다시 갈 만한 곳, 지도"
  ```

### Task 7: 셀러 폼 장소 칸, 미리 채우기, 목록 📍, 권한 기반 위치

**Files:**
- Modify: `src/lib/geo.ts`, Create: `src/lib/geo.test.ts`
- Create: `src/features/cellar/PlaceField.tsx`
- Modify: `src/features/cellar/CellarPage.tsx`
- Create: `src/features/cellar/CellarPage.place.test.tsx`

**Interfaces:**
- Consumes
  - Task 1: `isBarPlace`, `isKakaoPlaceUrl`, `BAR_KIND_LABEL`
  - Task 2: `getKakaoKey`
  - Task 3: `searchBarsByKeyword`, `toBarPlace`
  - Task 6: `entryDisplayName`
  - `track`
- Produces:
  ```ts
  // src/lib/geo.ts
  // getCurrentPosition()이 성공하면 그 좌표를 모듈 메모리에 기억한다(저장소에 쓰지 않음)
  export function getPositionIfGranted(): Promise<{ lat: number; lng: number } | null>
  // src/features/cellar/PlaceField.tsx
  export default function PlaceField(props: { value: BarPlace | null; onChange: (place: BarPlace | null) => void }): JSX.Element | null
  ```
- **규칙**
  - **`getPositionIfGranted`**
    - `navigator.permissions?.query({ name: 'geolocation' })`의 `state`가 `'granted'`면 `getCurrentPosition()`을 부른다. 실패하면 기억한 마지막 위치를 쓴다.
    - 그 밖의 경우(`prompt`, `denied`, API 없음, query 예외)에는 기억한 마지막 위치를 쓰고, 그것도 없으면 `null`이다.
    - **권한 프롬프트를 새로 띄우는 호출은 하지 않는다.**
  - **`PlaceField`**
    - `value`가 있으면
      - 라벨 `어디서 마셨나요?`와 `(선택)`을 보여준다.
      - 칩 `📍 {name}`과 `aria-label="장소 지우기"` 버튼을 보여준다. 그 버튼은 `onChange(null)`을 부른다.
    - `value`가 없고 `getKakaoKey()`가 있으면
      - 라벨과 `바 찾기` 버튼을 보여준다.
      - 누르면 `aria-label="바 이름 검색"` 입력과 `검색` 버튼이 나온다.
      - 검색을 제출하면 `searchBarsByKeyword(query, await getPositionIfGranted())`를 부른다.
      - 결과는 `{name} · {BAR_KIND_LABEL[kind]} · {address}` 형식의 버튼이다. 클릭하면 `onChange(toBarPlace(bar))`를 부르고 검색 UI를 닫는다.
      - 실패하면 `바를 찾지 못했어요. 다시 시도해 주세요`, 결과가 0개면 `검색 결과가 없어요`를 보여준다.
    - `value`가 없고 키도 없으면 `null`을 렌더한다.
  - **`CellarList`**
    - `useLocation().state?.addPlace`가 `isBarPlace`를 통과할 때만 그것을 초기 장소로 쓰고 폼을 연다. `showForm`의 초기값은 `Boolean(addWineId) || Boolean(initialPlace)`다.
    - 마운트 effect에서 state가 있으면 `navigate(location.pathname + location.search, { replace: true, state: null })`로 비운다.
  - **`EntryForm`**
    - `initialPlace: BarPlace | null` prop을 받아 `place` state로 둔다.
    - 사진 칸과 저장 버튼 사이에 `<PlaceField>`를 넣는다.
    - 저장
      - `addCellarEntry({ …기존 필드, ...(place ? { place } : {}) })`
      - 저장이 성공했고 `place`가 있으면 `track('bars_record_visit', { kind: place.kind })`를 보낸다.
  - **목록 항목**
    - `typeof e.place?.name === 'string'`이고 빈 문자열이 아니면 `📍 {name}`을 보여준다.
    - `isKakaoPlaceUrl(e.place.place_url)`이면 `<a target="_blank" rel="noreferrer">`, 아니면 `<span>`이다.
    - `displayName`은 `entryDisplayName`으로 바꾼다.

- [ ] **Step 1: `src/lib/geo.test.ts`에 실패하는 테스트를 쓴다** (각 테스트에서 `vi.resetModules()` 후 `await import('./geo')`. `navigator`는 `vi.stubGlobal`로 바꾼다)
  - `returns the live position when permission is granted`
  - `does not prompt when permission is not granted and returns the last known position`
    - `getCurrentPosition()`이 성공한 뒤, 권한 `state: 'prompt'`에서 `getPositionIfGranted()`를 부른다.
    - 결과는 그 좌표이고, `geolocation.getCurrentPosition` 호출 수는 1이다.
  - `returns null without the Permissions API and without a last position`
  - `never writes the position to web storage`: 위치를 받은 뒤 `localStorage.length === 0`이고 `sessionStorage.length === 0`이다.
- [ ] **Step 2: `src/features/cellar/CellarPage.place.test.tsx`에 실패하는 테스트를 쓴다**
  - **공통 준비**
    - `vi.mock('../../lib/places', …)`: `searchBarsByKeyword`를 mock하고 `toBarPlace`는 실제 구현을 쓴다.
    - `vi.mock('../../lib/analytics', () => ({ track: vi.fn() }))`
    - `localStorage.clear()`
    - 렌더: `<MemoryRouter initialEntries={[{ pathname: '/cellar', state }]}><Routes><Route path="/cellar/*" element={<CellarPage />} /></Routes></MemoryRouter>`
  - **테스트**
    - `opens the form prefilled from addPlace state`: `📍 테스트 바` 칩이 보인다.
    - `ignores a malformed addPlace state`: `state: { addPlace: { name: 'x' } }`이면 칩이 없고 폼도 닫혀 있다.
    - `saves the place and tracks bars_record_visit with only kind`
      - 직접 입력 이름을 넣고 `기록하기`를 클릭한다.
      - `JSON.parse(localStorage.getItem('winemate.cellar'))[0].place`가 `addPlace`와 같다.
      - `track`이 `('bars_record_visit', { kind: 'cocktail' })`로 호출된다.
    - `saves without a place key when no place is chosen`
      - `vi.spyOn(data, 'addCellarEntry')`로 감시한다.
      - 장소 없이 저장하면 인자에 `place` 키가 없다(`'place' in arg === false`).
      - `track`은 `bars_record_visit`로 호출되지 않는다.
    - `clearing the chip saves without a place`: `장소 지우기` 후 저장하면 `'place' in arg === false`다.
    - `바 찾기 selects a search result` (키를 stub한다)
      - mock 결과 1건에서 입력 `와인`으로 검색하고 결과를 클릭하면 `📍 {이름}` 칩이 보인다.
      - `searchBarsByKeyword`의 첫 인자는 `'와인'`이다.
    - `hides 바 찾기 without a Kakao key`
    - `list shows 📍 name and links only kakao urls`
      - 저장된 기록 둘: Kakao URL인 기록은 `link`의 `href`가 그 URL이다. `place_url: 'javascript:alert(1)'`인 기록은 텍스트만 있고 링크가 없다.
    - `entries without a place still render`: `place` 키가 없는 기존 형태의 기록도 이름이 보인다.
- [ ] **Step 3: 테스트가 실패하는지 확인한다**
  - Run: `npx vitest run src/lib/geo.test.ts src/features/cellar/CellarPage.place.test.tsx`
  - Expected: FAIL.
- [ ] **Step 4: `geo.ts`, `PlaceField`, `CellarPage` 변경을 구현한다**
- [ ] **Step 5: 테스트와 타입 검사를 확인한다**
  - Run: `npx vitest run && npx tsc -b`
  - Expected: 전체 PASS.
- [ ] **Step 6: 커밋한다**
  ```bash
  git add src/lib/geo.ts src/lib/geo.test.ts src/features/cellar
  git commit -m "feat(bars): 셀러 기록에 마신 바 — 미리 채우기, 바 찾기, 목록 표시"
  ```

### Task 8: 진입점, E2E, 문서

**Files:**
- Modify: `src/features/home/HomePage.tsx`
  - 기능 카드 그리드(`/recommend`, `/party`, `/gift`, `/guide`)에 다섯 번째 카드를 `col-span-2`로 추가한다.
  - 카드는 `🍸 주변 바`, 보조 문구 `근처 와인·칵테일·위스키바`, 링크 `/bars`다.
- Modify: `src/features/stores/StoresPage.tsx`: 제목 아래에 `마시러 갈 곳을 찾나요? → 주변 바` 링크(`/bars`)를 넣는다.
- Modify: `src/features/stores/StoresPage.test.tsx`: 링크 테스트를 추가한다.
- Modify: `src/features/cocktail/CocktailDetailPage.tsx`
  - `바에서 마시기` → `/bars?kind=cocktail`.
  - 조건부 장보기 섹션(`shopping`) **밖**, 항상 보이는 위치에 둔다.
- Modify: `src/features/recommendation/WineDetailPage.tsx`: `바에서 마시기` → `/bars?kind=wine`.
- Modify: `src/features/spirits/SpiritDetailPage.tsx`: `바에서 마시기` → `/bars?kind=${kindForSpiritCategory(spirit.category)}`.
- Create: `e2e/bars.spec.ts`
- Modify: `ARCHITECTURE.md`, `docs/launch-checklist.md`, `docs/backlog-v3.md`

**Interfaces:**
- Consumes: Task 1 `kindForSpiritCategory`. `HomePage`는 `react-router-dom`의 `Link`만 쓰고 `nearby`, `places`, `kakao` 모듈은 import하지 않는다.

- [ ] **Step 1: `StoresPage.test.tsx`에 `links to nearby bars`를 추가한다**: 이름이 `/주변 바/`인 링크의 `href`가 `/bars`다.
- [ ] **Step 2: `e2e/bars.spec.ts`를 쓴다** (preview 빌드에는 Kakao 키가 없다. 모든 테스트는 `passAgeGate`로 시작한다)
  - **시드**
    - `passAgeGate` 뒤에 `page.evaluate`로 `localStorage['winemate.cellar']`에 기록 1개를 넣는다.
    - 기록: `custom_wine_name: '테스트 와인'`, `rating: 5`, `drank_at: '2026-12-01'`, place `{ kakao_id: '999', name: 'E2E 와인바', address: '서울 중구', lat: 37.5665, lng: 126.978, kind: 'wine', place_url: 'https://place.map.kakao.com/999' }`.
  - `키 없음: 안내와 다녀온 바`
    - `/bars`에서 `지도 키가 설정되면 주변 바를 찾을 수 있어요`, `E2E 와인바`, `🚗 음주 후엔 운전하지 마세요`가 보인다.
  - `셀러 목록에 📍 바 이름`
    - `/cellar`에서 이름이 `📍 E2E 와인바`인 링크의 `href`가 `https://place.map.kakao.com/999`다.
  - `/stores → /bars`: `/주변 바/` 링크를 클릭하면 URL이 `/bars`다.
  - `칵테일 상세 → 바에서 마시기`
    - `/cocktails`에서 첫 칵테일 링크를 클릭하고, `바에서 마시기`를 클릭한다.
    - URL이 `/bars?kind=cocktail`이고, `칵테일바` 탭이 `aria-selected="true"`다.
- [ ] **Step 3: 진입점을 구현한다**
- [ ] **Step 4: 문서를 고친다**
  - `ARCHITECTURE.md`
    - 기능 라우트 목록에 `/bars`를 넣는다.
    - 다음 모듈을 한 줄씩 설명한다: `src/lib/kakao.ts`, `places.ts`, `barTaste.ts`, `barVisits.ts`, `src/features/nearby/`.
    - 개인정보 줄을 넣는다: 현재 좌표는 Kakao 검색에만 쓰고 메모리에만 둔다. 셀러 기록의 `place`는 바의 위치다.
    - "알려진 한계"에 `/bars` 실키 미확인을 추가한다.
  - `docs/launch-checklist.md`
    - **0012를 새 클라이언트 배포 전에 적용**하는 항목을 추가한다. 장소 없는 기록은 0012 전에도 저장되지만, 장소 붙은 기록은 실패한다.
    - Kakao 실키 스모크(https)에 다음을 추가한다.
      - `/bars` 결과의 실제 `category_name` 문자열이 `places.test.ts` 픽스처와 맞는지. 다르면 픽스처와 규칙을 고친다.
      - services 요청에 CSP 위반이 없는지.
      - 셀러 폼의 `바 찾기`가 동작하는지.
    - 단위·E2E 개수를 갱신한다.
  - `docs/backlog-v3.md`: "바 지도" 항목에 `/bars`로 일부 구현했다고 표시한다(방식 B, 큐레이션 C는 미구현).
- [ ] **Step 5: 전체를 검증한다**
  - Run: `npx tsc -b && npx vitest run && npx vite build && npm run budget`
  - Expected: 전체 PASS, 예산 통과.
  - **E2E (로컬은 chromium)**
    - 임시 `pw.tmp.config.ts`를 만든다. 내용은 `playwright.config.ts`에 `launchOptions.executablePath`를 더한 것이다: `%LOCALAPPDATA%/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-win64/chrome-headless-shell.exe`
    - `npx playwright test --browser=chromium -c pw.tmp.config.ts`를 실행한다.
    - 기존 8개와 새 4개가 모두 통과해야 한다.
    - 끝나면 임시 설정 파일을 지운다.
- [ ] **Step 6: 커밋한다**
  ```bash
  git add src/features/home/HomePage.tsx src/features/stores src/features/cocktail/CocktailDetailPage.tsx src/features/recommendation/WineDetailPage.tsx src/features/spirits/SpiritDetailPage.tsx e2e/bars.spec.ts ARCHITECTURE.md docs/launch-checklist.md docs/backlog-v3.md
  git commit -m "feat(bars): 진입점(홈·매장·상세), E2E, 문서"
  ```
