# 🥃 BarMate (구 WineMate)

한국 사용자를 위한 홈바 통합 웹앱 — 와인·칵테일·스피릿(위스키/양주)·홈바 인벤토리.
"오늘 뭐 마시지?"를 5분 안에 해결합니다.

- **내 재료로 지금 만들 수 있는 칵테일** (대체재 그래프 포함 매칭 — 킬러 기능)
- 위스키/양주 시세·"지금이 살 때" 지표·입고 알림, 하이볼 빌더
- 취향 기반 와인 추천 (30초 온보딩 + 마신 기록으로 자동 학습)
- 예산별 가성비 추천 + 채널별 시세 비교 (이마트/코스트코/데일리샷/편의점…)
- 픽업 매장 찾기 (주류 온라인 판매 불가 → 스마트오더 픽업 컨셉)
- 한식 중심 음식↔와인 양방향 페어링 (치킨 → 카바 브뤼!)
- 셀러 다이어리 + 오픈 타이머, 홈파티/선물 모드, AI 라벨 스캔·소믈리에 챗 (내 AI 키(Gemini/Claude)로 동작)
- PWA — 홈 화면에 설치 가능

## 빠른 시작 (백엔드 없이)

```bash
npm install
npm run dev
```

**그대로 동작합니다.** 환경변수가 없으면 자동으로 **로컬 모드**로 실행돼요
(카탈로그는 시드 JSON, 프로필/다이어리는 localStorage). AI 기능은 앱의 ⚙️ AI 키 설정에서 본인 키를 등록하면 쓸 수 있어요 (백엔드 불필요).

## 검증

```bash
npm run test         # 단위/통합 테스트 (추천 엔진, 페어링, 공유 개인정보 게이트 등)
npm run verify:seed  # 시드 데이터 게이트 (분포/FK/한식 비중/specific 비율)
npm run build        # 타입체크 + 프로덕션 빌드
```

## Supabase 연결 (선택)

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
4. AI 기능: 앱의 ⚙️ AI 키 설정(`/settings/ai`)에서 키 등록 — 서버 설정 불필요.
   키는 사용자 기기에만 저장되고 AI 제공사(Gemini/Claude)로 직접 전송됩니다.
5. 알림 Edge Functions:
   ```bash
   supabase functions deploy price-alert-check restock-check
   ```
   가격 알림 웹 푸시는 VAPID 키 추가 후 `supabase/migrations/0002`의 pg_cron 주석 참고.
6. 타입 재생성: `npm run gen:types`

## 배포 (Vercel)

```bash
vercel                      # vercel.json에 SPA rewrite/캐시 헤더 포함
vercel --prod
```
환경변수 3개(`VITE_*`)를 Vercel 프로젝트 설정에 추가하세요.

## 구조

`ARCHITECTURE.md` 참고. 핵심: **DataProvider 이중 모드**(local/supabase),
추천·페어링·파티 로직은 React 무관 순수 함수(`src/lib/`) + 테스트.

데이터 갱신 정책은 `docs/data-sourcing.md` (수동 큐레이션, 크롤링 스코프 아웃).

> ⚖️ 시세는 참고용이며 매장별로 다를 수 있습니다. 주류는 온라인 결제 후 매장 픽업만 가능합니다.
