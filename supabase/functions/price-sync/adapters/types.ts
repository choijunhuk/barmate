// 시세 소스 어댑터 인터페이스 — 소스 추가/제거가 쉬운 플러그인 구조.
// 각 어댑터는 robots.txt·약관 준수 여부를 반드시 문서화하고, enabled=false면 실행되지 않는다.
export interface PriceQuote {
  wine_id?: string
  spirit_id?: string
  channel: string
  price_krw: number
  is_sale?: boolean
}

export interface PriceAdapter {
  name: string
  enabled: boolean
  // 합법성 근거 — SOURCES.md와 일치해야 함
  legalBasis: string
  fetchQuotes(): Promise<PriceQuote[]>
}
