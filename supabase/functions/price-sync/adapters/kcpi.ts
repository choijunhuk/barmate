import type { PriceAdapter, PriceQuote } from './types.ts'

// 🔶 준비 스텁 — 한국소비자원 참가격(공공데이터포털) 오픈 API.
// 합법성: 공공데이터법에 따른 오픈 API(무료, 출처표기 의무). 크롤링 아님.
// 미활성 사유: (1) 데이터포털 서비스키 발급 필요(KCPI_SERVICE_KEY 시크릿),
// (2) 참가격 품목은 생필품 위주라 주류 SKU 커버리지 검증 후 wine_id/spirit_id 매핑 테이블 필요.
// 활성화 절차: 시크릿 등록 → 품목 매핑(kcpi_item_map 테이블) 작성 → enabled=true.
export const kcpiAdapter: PriceAdapter = {
  name: 'kcpi-chamgagyeok',
  enabled: false,
  legalBasis:
    '공공데이터포털 오픈 API (한국소비자원 참가격). 이용약관상 무료 재사용 허용, 출처표기 의무. 서비스키·품목 매핑 확보 후 활성화.',
  async fetchQuotes(): Promise<PriceQuote[]> {
    const key = Deno.env.get('KCPI_SERVICE_KEY')
    if (!key) throw new Error('kcpi 어댑터 비활성: KCPI_SERVICE_KEY 미설정')
    throw new Error('kcpi 어댑터 비활성: 주류 품목 매핑(kcpi_item_map) 미구축')
  },
}
