import { describe, it, expect } from 'vitest'
import { findFoodsForWine, findPairingsForFood } from './pairing'
import type { Pairing, Wine } from '../types'

const cava = { id: 'freixenet-cava', type: 'sparkling', name_ko: '프레시넷 카바 브뤼' } as Wine
const montes = { id: 'montes-alpha', type: 'red', name_ko: '몬테스 알파' } as Wine
const wines = [cava, montes]

const pairings: Pairing[] = [
  {
    id: 'p1',
    food_name_ko: '치킨',
    food_category: '치킨',
    match_level: 'specific',
    wine_type: null,
    wine_id: 'freixenet-cava',
    match_score: 5,
    reason_ko: '기름진 튀김을 탄산이 씻어줘요',
  },
  {
    id: 'p2',
    food_name_ko: '치킨',
    food_category: '치킨',
    match_level: 'category',
    wine_type: 'sparkling',
    wine_id: null,
    match_score: 4,
    reason_ko: '치킨엔 스파클링 전반이 무난해요',
  },
  {
    id: 'p3',
    food_name_ko: '삼겹살',
    food_category: '한식',
    match_level: 'specific',
    wine_type: null,
    wine_id: 'montes-alpha',
    match_score: 5,
    reason_ko: '구운 고기 지방과 탄닌의 조화',
  },
]

describe('findPairingsForFood', () => {
  // Phase 3 게이트: 치킨 검색 시 specific(카바)이 category(스파클링)보다 위
  it('치킨 → specific 상단, category 하단', () => {
    const r = findPairingsForFood(pairings, wines, '치킨')
    expect(r.specific[0].wine.id).toBe('freixenet-cava')
    expect(r.category[0].wine_type).toBe('sparkling')
  })

  it('부분 일치 검색', () => {
    const r = findPairingsForFood(pairings, wines, '삼겹')
    expect(r.specific[0].wine.id).toBe('montes-alpha')
  })

  it('카테고리명 검색', () => {
    const r = findPairingsForFood(pairings, wines, '한식')
    expect(r.specific).toHaveLength(1)
  })

  it('빈 검색어 → 빈 결과', () => {
    const r = findPairingsForFood(pairings, wines, '  ')
    expect(r.specific).toHaveLength(0)
    expect(r.category).toHaveLength(0)
  })

  it('없는 wine_id를 가리키는 specific은 제외', () => {
    const broken: Pairing = { ...pairings[0], id: 'px', wine_id: 'ghost' }
    const r = findPairingsForFood([broken], wines, '치킨')
    expect(r.specific).toHaveLength(0)
  })
})

describe('findFoodsForWine', () => {
  it('specific이 category보다 먼저', () => {
    const r = findFoodsForWine(pairings, cava)
    expect(r[0].match_level).toBe('specific')
    expect(r[1].match_level).toBe('category')
  })

  it('타입 일치 category 포함', () => {
    const r = findFoodsForWine(pairings, montes)
    expect(r.map((p) => p.id)).toEqual(['p3'])
  })
})
