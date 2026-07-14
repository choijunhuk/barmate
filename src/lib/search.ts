import type { Cocktail, Spirit, Wine } from '../types'

// 통합 검색 — 와인·스피릿·칵테일 (로컬 모드에서 beverages 뷰와 동등한 클라이언트 구현)
export interface BeverageHit {
  kind: 'wine' | 'spirit' | 'cocktail'
  id: string
  name_ko: string
  name_en: string
  sub: string // 카테고리/타입 표시용
}

export function searchBeverages(
  query: string,
  wines: Wine[],
  spirits: Spirit[],
  cocktails: Cocktail[],
  limit = 10,
): BeverageHit[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  const match = (ko: string, en: string) => ko.includes(query.trim()) || en.toLowerCase().includes(q)

  const hits: BeverageHit[] = [
    ...wines
      .filter((w) => match(w.name_ko, w.name_en))
      .map((w) => ({ kind: 'wine' as const, id: w.id, name_ko: w.name_ko, name_en: w.name_en, sub: '와인' })),
    ...spirits
      .filter((s) => match(s.name_ko, s.name_en))
      .map((s) => ({ kind: 'spirit' as const, id: s.id, name_ko: s.name_ko, name_en: s.name_en, sub: '스피릿' })),
    ...cocktails
      .filter((c) => match(c.name_ko, c.name_en))
      .map((c) => ({ kind: 'cocktail' as const, id: c.id, name_ko: c.name_ko, name_en: c.name_en, sub: '칵테일' })),
  ]
  // 접두 일치 우선
  return hits
    .sort((a, b) => Number(b.name_ko.startsWith(query.trim())) - Number(a.name_ko.startsWith(query.trim())))
    .slice(0, limit)
}

export function beverageUrl(hit: BeverageHit): string {
  return hit.kind === 'wine' ? `/wine/${hit.id}` : hit.kind === 'spirit' ? `/spirit/${hit.id}` : `/cocktail/${hit.id}`
}
