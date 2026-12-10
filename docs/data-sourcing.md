# 데이터 수급 전략

## 원칙

- **초기: 수동 큐레이션.** 와인/시세/재고 데이터는 주 1회 수동 갱신한다.
- **크롤링은 이 저장소 범위 밖.** 별도 프로젝트로 분리하며, 반드시 대상 사이트의
  robots.txt와 이용약관을 준수해야 한다. 약관상 금지된 자동 수집은 하지 않는다.
- 국내 가격을 수집한 항목은 참고 시세임을 표시한다. 참고 카탈로그에만 있는 상품은 `국내 시세 미집계`로 표시한다.

## 갱신 워크플로 (주 1회)

1. `src/data/seed/*.json` 편집 (와인 추가, 시세 레코드 추가 — 기존 레코드는 히스토리로 보존)
2. `npm run verify:seed` — 분포/FK/비율 게이트 통과 확인
3. Supabase 모드를 쓰는 환경은 마이그레이션을 적용한 뒤 `npm run seed:supabase`로 반영한다. 기존 가격 기록 ID를 유지하고 새 관측에는 새 ID를 부여한다.
4. 커밋: `data: YYYY-MM-DD 시세 갱신`

## 향후 어드민 페이지 (v2 스코프)

- Supabase 대시보드 테이블 에디터를 임시 어드민으로 사용 (RLS상 쓰기는 service_role만)
- 전용 어드민 UI는 별도 라우트(`/admin`) + Supabase Auth role 체크로 구현 예정

## 데이터 출처 가이드

### 칵테일과 주류

| 데이터 | 공개 출처 | 앱 반영 |
|---|---|---|
| 칵테일 레시피 548종 | [Bar Assistant Public Data](https://github.com/bar-assistant/data/tree/230f2d223eeac45ea29b104cbb464901b823afcc), [MIT 라이선스](../public/licenses/bar-assistant.txt) | 재료와 수량을 정규화하고 제조법을 한국어로 요약했다. 기존 레시피와 재료 ID를 우선 재사용했다. 상세 화면에서 원래 레시피에 접근할 수 있다. |
| 주류 2,471종 | [Pace, E. / The Remade Agency, Global Spirits Inventory](https://github.com/the-remade-agency/global-spirits-inventory/tree/563188ded25c041e1c13304036ab452cdbd1628e), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 제품 단위 출처와 도수가 있는 병입 제품을 선별했다. 제품명과 분류를 앱 형식으로 정리했다. 국내 가격, 관능 점수, 개봉 기한은 별도 확인이 필요하다. |

대표 칵테일 18종, 정확히 식별된 주류 5종과 와인 2종에는 Wikimedia Commons의 공개 라이선스 사진을 추가했다. Commons가 제공하는 480px 축소본을 앱에서 직접 제공하며, [이미지별 저작자·라이선스·원본 페이지](../src/data/seed/beverage_images.json)를 상세 화면에 표기한다. 축소본에는 별도 편집을 가하지 않았으며, 원본과 각 CC BY-SA 라이선스 정보는 파일별 Commons 페이지에서 확인할 수 있다. 다른 항목은 기존 병 일러스트를 사용한다. 레시피가 범위로 제시한 용량은 시작값을 사용했다. 한국어 이름을 확인하지 못한 항목은 원어명을 표시한다.

### 와인 참조 카탈로그

기존 국내 시세 와인 119종에 [X-Wines 공개 100종 표본](https://github.com/rogerioxavier/X-Wines/blob/5e43c7f38ff4abaee1815f84dbdd2b54aa873b1d/Dataset/last/XWines_Test_100_wines.csv)을 기반으로 99종을 추가했다. 데이터는 [CC0 1.0](https://github.com/rogerioxavier/X-Wines/blob/5e43c7f38ff4abaee1815f84dbdd2b54aa873b1d/LICENSE)이며, 원 자료의 `WineID`를 `xwines-<WineID>`로 보존한다. 표본의 `Marc d'Alsace Riesling`(48% 증류주)은 와인 분류 오류로 제외했다. 와인명은 원문으로 표시한다. 국내 가격·단맛·탄닌·권장 온도·개봉 후 기한이 원 자료에 없는 경우 비워 두고, 바디·산미는 원 자료의 문자 분류를 설명에 표기했다. 이 데이터에 기반한 발표·출판에는 [X-Wines 논문](https://doi.org/10.3390/bdcc7010020)을 인용한다.

| 데이터 | 출처 | 방법 |
|---|---|---|
| 와인 기본 정보 | 수입사 공식 자료, 와인서쳐 공개 정보 | 수동 입력 |
| 시세 | 이마트/코스트코/데일리샷 등 매장 방문·공식 앱 확인 | 수동 기록 |
| 매장 | 각 체인 공식 매장 찾기 | 수동 입력 |
| 재고 | 스마트오더 앱 표시 기준 | 수동, `last_checked` 필수 |
