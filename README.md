<div align="center">

<img src="public/icon-192.png" width="80" alt="BarMate 아이콘" />

# BarMate

**오늘 밤, 뭐 마실까요?**<br />
집에 있는 재료, 내 취향, 내 예산으로 한 잔을 골라주는 홈바 앱

[![CI](https://github.com/choijunhuk/barmate/actions/workflows/ci.yml/badge.svg)](https://github.com/choijunhuk/barmate/actions/workflows/ci.yml)
![PWA](https://img.shields.io/badge/PWA-installable-6b1f2e)
![AI](https://img.shields.io/badge/AI-bring_your_own_key-c07d1e)

**[barmate-chi.vercel.app](https://barmate-chi.vercel.app)** 에서 바로 써 보세요<br />
안드로이드 앱: **[BarMate 0.6.0 APK 다운로드](https://github.com/choijunhuk/barmate/releases/download/android-v0.6.0/barmate.apk)**

<img src="docs/screenshots/hero.png" width="100%" alt="BarMate 화면 네 장: 홈, 메뉴판 스캔 추천, 네그로니 레시피(다크 모드), 예산별 와인 추천" />

</div>

와인·칵테일·위스키를 한 앱에서. 집에서는 가진 재료로 만들 수 있는 칵테일을, 바에서는 메뉴판 속 내 취향 한 잔을,
살 때는 어디가 싼지를 알려줘요. 설치 없이 웹에서 바로 쓰고, 위쪽 `앱 설치`를 누르면 홈 화면에 앱처럼 추가할 수 있어요
(안드로이드는 바로 설치, 아이폰·카카오톡 안 브라우저는 방법 안내).

## 🏠 집에서

<table>
<tr>
<td width="50%" valign="top">

- **내 재료로 지금 만들 수 있는 칵테일** — 재료를 등록하면 바로 만들 수 있는 것과 하나만 더 사면 되는 것을 나눠 보여줘요
- **술 목록 붙여넣기** — 메모장에 적어 둔 목록을 붙여넣으면 한 번에 등록해요. 한두 글자 오타는 고쳐서 보여주고, 안동소주·고량주처럼 레시피에 없는 술도 이름 그대로 남겨요
- **없는 재료는 대체재로** — 드라이 진 대신 보드카 1:1처럼, 맛이 어떻게 달라지는지까지
- **지거가 없어도** — 소주잔·숟가락 계량으로 바꿔 보기, 1잔·2잔·4잔 분량 조절
- **취향 맞춤 와인** — 30초 취향 테스트, 마신 기록이 쌓일수록 자동으로 학습
- **치킨엔 카바 브뤼** — 한식 중심 음식↔술 페어링
- **셀러 다이어리** — 마신 술 기록, 딴 와인 오픈 타이머, 홈파티·선물 모드

</td>
<td width="25%" valign="top"><img src="docs/screenshots/home-bar.png" alt="내 바 — 보유 재료 목록" /></td>
<td width="25%" valign="top"><img src="docs/screenshots/cocktail-dark.png" alt="네그로니 상세 — 가진 재료 표시와 대체재 (다크 모드)" /></td>
</tr>
</table>

## 🍸 바에서

<table>
<tr>
<td width="50%" valign="top">

- **메뉴판 스캔** — 메뉴판을 찍으면 AI가 메뉴를 읽고, 내 기록을 바탕으로 세 잔을 골라줘요
  - 전에 ★5 준 술, 자주 즐기는 종류, 좋아하는 베이스를 이유로 함께 보여줘요
  - 전에 ★2 이하로 평가한 술은 경고, 오늘 밤 이미 마신 술은 기본으로 빼요
  - 고른 술은 `이걸로 기록` 한 번으로 셀러 다이어리에
- **주변 바** — 근처 와인바·칵테일바·위스키바를 내 취향 순으로, 다시 갈 만한 곳은 따로 모아요

</td>
<td width="50%" valign="top" align="center"><img src="docs/screenshots/menu-scan-demo.gif" width="300" alt="메뉴판 스캔 데모: 홈 → 메뉴판 스캔 → 메뉴 읽는 중 → 오늘의 추천" /></td>
</tr>
</table>

## 🛒 살 때

<table>
<tr>
<td width="50%" valign="top">

- **매대 스캔** — 마트 진열대를 찍으면 AI가 술과 가격표를 읽고, 다른 채널 시세와 비교해 `데일리샷이 6% 더 싸요`처럼 알려줘요
  - 취향과 가격을 함께 보고 살 만한 술을 최대 세 병 골라줘요. 1L·1.75L 대용량도 700ml(와인은 750ml) 기준으로 환산해 비교해요
  - 코스트코·이마트 트레이더스 같은 매장을 고르고 찍으면, 본 가격을 기억해 다음 매장에서 함께 비교해요
  - 화면 안 카메라로 바로 찍거나 사진을 골라요. 옆 칸은 이어 찍으면 합쳐져요

</td>
<td width="50%" valign="top" align="center"><img src="docs/screenshots/aisle-scan.png" width="300" alt="매대 스캔: 코스트코를 고르고 진열대를 찍으면, 조니워커 레드 1L가 700ml 환산으로 롯데마트보다 5% 싸고 전에 ★4를 줬다는 이유와 함께 살 만한 술로 나와요" /></td>
</tr>
</table>

<table>
<tr>
<td width="50%" valign="top">

- **채널별 시세 비교** — 코스트코·이마트·롯데마트·와인나라·데일리샷·편의점 가격을 한눈에, 최저가 표시
- **지금이 살 때** — 6개월 평균 대비 지금 가격이 싼지, 가격 알림·입고 알림
- **예산별 가성비 추천** — 1만원대부터 10만원+까지
- **라벨 스캔** — 병 라벨을 찍으면 어떤 술인지 찾아줘요
- **픽업 매장 찾기** — 주류는 온라인 결제 후 매장 픽업(스마트오더)만 가능해서, 재고 있는 근처 매장을 찾아줘요

</td>
<td width="25%" valign="top"><img src="docs/screenshots/price-compare.png" alt="조니워커 레드 — 지금이 살 때 지표와 채널별 시세" /></td>
<td width="25%" valign="top"><img src="docs/screenshots/recommend.png" alt="예산별 와인 추천" /></td>
</tr>
</table>

## 🔑 AI는 내 키로, 기록은 내 기기에

- **서버 비용 0** — 라벨 스캔·AI 소믈리에·메뉴판 스캔·매대 스캔은 사용자가 등록한 Gemini 또는 Claude 키로 브라우저에서 바로 호출해요. Gemini 무료 키로도 돼요
- **키는 기기에만** — 앱 서버를 거치지 않고 AI 제공사로만 전송돼요
- **스캔은 사진만** — 라벨·메뉴판·진열대 스캔은 사진과 고정된 지시문만 AI로 가고, 마신 기록·취향·고른 매장은 보내지 않아요. 메뉴판·매대 추천 계산은 기기 안에서 해요
- **AI 소믈리에는 질문과 후보만** — 입력한 질문, 예산·종류에 맞는 와인 후보(최대 20개), 만들 수 있는 칵테일이 있으면 홈바 재료 이름이 AI로 가요. 마신 기록·취향은 보내지 않고, 답 중 DB에 있는 술만 추천으로 보여줘요
- **찍은 가격도 기기에만** — 매대 스캔에서 기억한 가격은 서버로 보내지 않고 1년이 지나면 지워져요. `기억한 가격 지우기`로 언제든 지울 수 있어요
- **위치는 바 검색에만** — 주변 바를 찾을 때 Kakao로만 보내고, 저장하거나 분석에 쓰지 않아요

## 빠른 시작

```bash
npm install
npm run dev
```

환경변수가 없으면 **로컬 모드**로 바로 동작해요. 카탈로그는 시드 JSON, 프로필·다이어리는 브라우저 localStorage에 저장돼요.
AI 기능은 앱의 ⚙️ → AI 키 설정(`/settings/ai`)에서 본인 키를 등록하면 쓸 수 있어요.

<details>
<summary><b>검증</b></summary>

```bash
npm run test         # 단위·통합 테스트 (추천 엔진, 페어링, 메뉴판 추천, 공유 개인정보 게이트 등)
npm run e2e          # Playwright E2E
npm run verify:seed  # 시드 데이터 게이트 (분포/FK/한식 비중/specific 비율)
npm run build        # 타입체크 + 프로덕션 빌드
npm run budget       # 번들 크기 예산 (250KB gzip)
```

</details>

<details>
<summary><b>Supabase 연결 (선택)</b></summary>

1. Supabase 프로젝트 생성 후 마이그레이션 적용:
   ```bash
   supabase link --project-ref <ref>
   supabase db push        # supabase/migrations/*.sql
   ```
2. 시드 주입:
   ```bash
   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npm run seed:supabase
   ```
3. `.env` 작성 (`.env.example` 참고):
   ```
   VITE_SUPABASE_URL=https://<ref>.supabase.co
   VITE_SUPABASE_ANON_KEY=<anon key>
   VITE_KAKAO_MAP_KEY=<kakao javascript key>   # 없으면 매장 리스트뷰 폴백
   ```
4. AI 기능: 앱의 AI 키 설정(`/settings/ai`)에서 키 등록 — 서버 설정 불필요.
   키는 사용자 기기에만 저장되고 AI 제공사(Gemini/Claude)로 직접 전송됩니다.
5. 알림 Edge Functions:
   ```bash
   supabase functions deploy price-alert-check restock-check
   ```
   가격 알림 웹 푸시는 VAPID 키 추가 후 `supabase/migrations/0002`의 pg_cron 주석 참고.
6. 타입 재생성: `npm run gen:types`

</details>

## 배포 (Vercel)

프로덕션: **https://barmate-chi.vercel.app**

Vercel GitHub 연동으로 배포해요. 명령을 따로 칠 필요가 없어요.

- `main`에 머지(푸시) → 프로덕션 자동 배포
- 다른 브랜치·PR → 미리보기(preview) 주소가 PR에 달림
- `vercel.json`에 SPA rewrite와 캐시 헤더(`/sw.js` no-cache, `/assets/*` 1년 immutable)가 있어요

키가 없어도 로컬 모드(시드 데이터 + 기기 저장)로 동작해요. 클라우드 저장·지도를 켜려면 Vercel 프로젝트 설정 →
Environment Variables에 `VITE_SUPABASE_URL`·`VITE_SUPABASE_ANON_KEY`·`VITE_KAKAO_MAP_KEY`를 넣고 다시 배포하세요
(빌드할 때 번들에 들어가는 값이라 넣은 뒤 재배포가 필요해요).

## 안드로이드 APK

`android/`는 프로덕션 웹을 크롬 TWA(Trusted Web Activity)로 띄우는 껍데기 앱이에요. 앱 코드가 없어서 웹을 배포하면 앱도 그대로 바뀌고,
APK는 `android/` 쪽을 고칠 때만 다시 만들면 돼요.

- 받는 곳: [BarMate Android 0.6.0 릴리스](https://github.com/choijunhuk/barmate/releases/tag/android-v0.6.0) (설치할 때 다운로드한 앱을 설치할 수 있도록 Android 설정에서 허용해야 할 수 있어요)
- 주소창 없이 뜨는 조건: `public/.well-known/assetlinks.json`의 지문이 APK 서명 키와 같아야 해요
- 다시 만들기: 서명 키 설정 `~/.android/barmate-keystore.properties`(저장소에 넣지 않아요)를 두고

  ```bash
  cd android && ./gradlew assembleRelease
  ```

  배포할 커밋에 `android-v<버전>` 태그를 붙이고 서명 검증을 마친 APK를 해당 GitHub 릴리스에 첨부해요.

## 구조

React 18 · TypeScript · Vite · Zustand · Tailwind CSS v4 · Vitest · Playwright · Supabase(선택)

- **DataProvider 이중 모드** — 같은 화면이 로컬 모드(시드 JSON + localStorage)와 Supabase 모드에서 그대로 동작
- **로직은 순수 함수** — 추천·페어링·칵테일 매칭·메뉴판 추천은 React와 무관한 `src/lib/`에 두고 테스트
- 자세한 구조는 [`ARCHITECTURE.md`](ARCHITECTURE.md), 데이터 갱신 정책은 [`docs/data-sourcing.md`](docs/data-sourcing.md), 출처·합법성은 [`SOURCES.md`](SOURCES.md)

예전 이름은 WineMate예요. 패키지 이름과 브라우저 저장 키(`winemate.*`)에 그 이름이 남아 있어요.

> ⚖️ 시세는 참고용이며 매장별로 다를 수 있습니다. 주류는 온라인 결제 후 매장 픽업만 가능합니다. 만 19세 이상만 이용할 수 있습니다.
