# 데이터·이미지 소스 합법성 문서

BarMate는 **저작권·이용약관 위반 소지가 있는 크롤링을 하지 않는다.** 모든 자동 수집 소스는
공개 API 또는 명시적 재사용 허용(오픈 라이선스) 소스로 한정하며, 근거를 아래에 문서화한다.

## 이미지 소스 (Phase P2)

### tier-1 — 오픈 라이선스 자동 수집 (`supabase/functions/image-sync/`)

| 소스 | 라이선스 | 근거 | 표기 의무 |
|---|---|---|---|
| **Wikimedia Commons** | CC0 / CC BY / CC BY-SA / Public Domain | [Commons 재사용 지침](https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia). 공개 MediaWiki API 사용. NonCommercial/NoDerivatives 라이선스는 코드에서 필터로 제외. | 저작자 + 라이선스 + 원본 페이지 링크 (`beverage_images` 테이블 + 상세 페이지 출처 컴포넌트) |
| **Wikidata P18 폴백** | 메타데이터 CC0, 이미지는 Commons 개별 라이선스 | Commons 직접 검색 실패 시 [Wikidata 공개 API](https://www.wikidata.org/w/api.php)로 엔티티→P18 파일명만 조회. 실제 파일·라이선스 검증은 Commons 경로와 동일(`ALLOWED_LICENSE` 게이트). 저장 시 source='wikimedia'. | 동일 |
| **Open Food Facts** (스텁) | 데이터 ODbL, 이미지 CC BY-SA | [OFF 재사용](https://world.openfoodfacts.org/terms-of-use). 어댑터 스텁만 두고 라이선스 검증 로직 확정 후 활성화 예정 | 동일 |

**수집 규칙(코드로 강제):**
- `ALLOWED_LICENSE` 정규식으로 CC0/CC-BY/CC-BY-SA/Public Domain만 통과. 그 외는 저장 안 함.
- 모든 이미지는 `license` / `author` / `source_page_url`을 필수 저장. 누락 시 삽입 실패.
- 상세 페이지에 `ImageAttribution` 컴포넌트로 출처를 항상 표기.

### tier-2 — 절차적 SVG 일러스트 (`src/components/ui/BottleArt.tsx`)

외부 이미지 생성 API 없이, 카테고리·색·도수 데이터로 병/잔 실루엣을 결정적으로 생성.
저작권 이슈 원천 없음. 오픈 이미지가 없는 술의 통일된 폴백 = 앱 아이덴티티.

### tier-3 — 유저 크라우드소싱 (`supabase/functions` + 어드민 검수)

라벨 스캔 시 사용자가 **명시적으로 동의**한 사진만 `status='pending'`으로 제출 → 어드민 검수 큐 →
승인 시 `active` 승격. 동의 없는 사진은 절대 공유 풀에 들어가지 않는다(RLS로 강제).

## ❌ 하지 않는 것

- 쇼핑몰(이마트몰/데일리샷/와인나라 등) 상품 사진 수집 — **저작권 침해**
- 로그인·세션이 필요한 페이지 스크래핑
- robots.txt 또는 이용약관이 자동 수집을 금지한 사이트 접근

## 시세 소스 (Phase P3)

`supabase/functions/price-sync/adapters/` — 소스별 어댑터 플러그인 구조. 각 어댑터는 `enabled` 플래그와
`legalBasis`를 코드에 명시하며, 아래 표와 일치해야 한다.

| 어댑터 | 상태 | 합법성 근거 |
|---|---|---|
| **manual-curation** | ✅ 활성 | 어드민이 매장 방문·공식 앱에서 확인해 직접 입력(`price_quote_queue`). 자동 수집 아님 → 저작권/약관 이슈 없음. **초기 유일한 활성 소스.** |
| **dailyshot** | ⛔ 비활성 스텁 | 국내 주류 커머스는 공개 시세 API가 없고, 상품 페이지 스크래핑은 이용약관·저작권 위반 소지. 공식 제휴 API 확보 전까지 `enabled=false`, 실행 시 예외. |
| **kcpi-chamgagyeok** | 🔶 준비 스텁 | 한국소비자원 참가격 [공공데이터포털 오픈 API](https://www.data.go.kr/data/3043385/openapi.do) — 무료·합법, 출처표기 의무. 서비스키(`KCPI_SERVICE_KEY`)와 주류 품목 매핑(`kcpi_item_map`) 확보 후 활성화. |

**안전장치(코드로 강제):**
- 반영 전 `isSane()` 검증(1,000~5,000,000원, 참조·채널 필수). 실패분은 반영하지 않음.
- 큐 데이터가 전부 검증 실패면 "소스 구조 변경 의심"으로 `sync_logs`에 error 기록(어드민 알림). **조용히 잘못된 가격이 들어가는 것을 방지.**
- price-sync는 pg_cron 일 1회. 반영 후 알림 파이프라인(price-alert-check/restock-check) 트리거.

**하지 않는 것**: robots.txt/약관이 금지한 사이트 스크래핑, 로그인 세션 필요 페이지 수집.
