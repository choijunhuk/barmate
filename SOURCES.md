# 데이터·이미지 소스 합법성 문서

BarMate는 **저작권·이용약관 위반 소지가 있는 크롤링을 하지 않는다.** 모든 자동 수집 소스는
공개 API 또는 명시적 재사용 허용(오픈 라이선스) 소스로 한정하며, 근거를 아래에 문서화한다.

## 이미지 소스 (Phase P2)

### tier-1 — 오픈 라이선스 자동 수집 (`supabase/functions/image-sync/`)

| 소스 | 라이선스 | 근거 | 표기 의무 |
|---|---|---|---|
| **Wikimedia Commons** | CC0 / CC BY / CC BY-SA / Public Domain | [Commons 재사용 지침](https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia). 공개 MediaWiki API 사용. NonCommercial/NoDerivatives 라이선스는 코드에서 필터로 제외. | 저작자 + 라이선스 + 원본 페이지 링크 (`beverage_images` 테이블 + 상세 페이지 출처 컴포넌트) |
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

## 시세 소스 (Phase P3 — 별도 문서화)

`supabase/functions/price-sync/adapters/` 각 어댑터 상단 주석에 robots.txt·약관 준수 여부를 명시하며,
공개 API 또는 명시적 허용 소스만 활성화한다. Phase P3에서 이 문서에 소스별 근거를 추가한다.
