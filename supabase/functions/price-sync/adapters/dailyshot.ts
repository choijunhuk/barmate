import type { PriceAdapter, PriceQuote } from './types.ts'

// ⛔ 비활성 스텁 — 자동 수집 근거를 댈 수 없어 구현하지 않는다.
// 데일리샷 등 국내 주류 커머스는 공개 시세 API가 없고, 상품 페이지 스크래핑은
// 이용약관·저작권 위반 소지가 있다. 공식 제휴 API 또는 명시적 허용을 확보하기 전까지 enabled=false.
// (SOURCES.md의 "하지 않는 것" 참고)
export const dailyshotAdapter: PriceAdapter = {
  name: 'dailyshot',
  enabled: false,
  legalBasis: '미확보 — 공개 API 없음, 스크래핑은 약관 위반 소지. 제휴 확보 시에만 활성화.',
  async fetchQuotes(): Promise<PriceQuote[]> {
    throw new Error('dailyshot 어댑터는 비활성 상태입니다 (합법 근거 미확보)')
  },
}
