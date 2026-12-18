import { describe, expect, it } from 'vitest'
import { matchLabel, parseLabelItems, LABEL_LIMIT, type LabelItem } from './label'
import { matchShelf } from './shelf'

const wines = [
  { id: 'frontera-cabernet-sauvignon', name_ko: '프론테라 카베르네 소비뇽', name_en: 'Frontera Cabernet Sauvignon' },
  { id: 'villa-maria-sb', name_ko: '빌라 마리아 소비뇽 블랑', name_en: 'Villa Maria Private Bin Sauvignon Blanc' },
]
const spirits = [
  { id: 'suntory-kakubin', name_ko: '산토리 가쿠빈', name_en: 'Suntory Kakubin' },
  { id: 'johnnie-walker-red', name_ko: '조니워커 레드 레이블', name_en: 'Johnnie Walker Red Label' },
  { id: 'johnnie-walker-black', name_ko: '조니워커 블랙 레이블', name_en: 'Johnnie Walker Black Label' },
]
const base: LabelItem = {
  found: true,
  kind: 'wine',
  name_en: 'Concha y Toro FRONTERA Cabernet Sauvignon',
  name_ko: null,
  grape: 'Cabernet Sauvignon',
  category: null,
  country: 'Chile',
  confidence: 'high',
}

describe('parseLabelItems', () => {
  it('병마다 하나씩, 연도는 빼고, 같은 제품은 1번만', () => {
    const items = parseLabelItems({
      items: [
        { kind: 'wine', name_en: 'Frontera Cabernet Sauvignon 2022', confidence: 'high' },
        { kind: 'spirit', name_en: 'Old Parr 12 Year Old', name_ko: '올드파 12년', category: 'whisky', grape: 'x' },
        { kind: 'wine', name_en: 'Frontera Cabernet Sauvignon 2021' },
      ],
    })
    expect(items.map((i) => i.name_en)).toEqual(['Frontera Cabernet Sauvignon', 'Old Parr 12 Year Old'])
    expect(items[1]).toMatchObject({ kind: 'spirit', category: 'whisky', grape: null, confidence: 'low' })
  })
  it('증류주 이름의 숫자는 연도로 보지 않는다', () => {
    const [item] = parseLabelItems({ items: [{ kind: 'spirit', name_en: 'Don Julio 1942' }] })
    expect(item.name_en).toBe('Don Julio 1942')
  })
  it('한글 이름이 있든 없든 같은 병은 1번만', () => {
    const items = parseLabelItems({
      items: [
        { kind: 'spirit', name_en: 'Old Parr 12 Year Old', name_ko: '올드파 12년' },
        { kind: 'spirit', name_en: 'old parr 12 year old', name_ko: null },
      ],
    })
    expect(items).toHaveLength(1)
  })
  it('예전 한 병짜리 형식도 한 병으로 받고, 종류를 모르면 null', () => {
    const items = parseLabelItems({ found: true, name_en: 'Frontera Cabernet Sauvignon', kind: 'beer', grape: 'x' })
    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({ kind: null, grape: null, category: null })
  })
  it('이름 없는 병·깨진 항목은 버리고, 최대 개수까지만', () => {
    expect(parseLabelItems({ items: [null, 3, { kind: 'wine', name_en: '  ' }] })).toEqual([])
    expect(parseLabelItems(null)).toEqual([])
    expect(parseLabelItems({ found: false })).toEqual([])
    const many = Array.from({ length: 12 }, (_, i) => ({ kind: 'wine', name_en: `Wine ${i}` }))
    expect(parseLabelItems({ items: many })).toHaveLength(LABEL_LIMIT)
  })
})

describe('matchLabel', () => {
  it('와인 라벨은 wines에서 대소문자 무시, 단어 단위로 찾는다', () => {
    expect(matchLabel(base, wines, spirits)).toMatchObject({
      matched_wine_id: 'frontera-cabernet-sauvignon',
      matched_spirit_id: null,
    })
  })
  it('스피릿은 spirits에서 찾고, 한글 이름으로도 찾는다', () => {
    expect(matchLabel({ ...base, kind: 'spirit', name_en: 'Kakubin' }, wines, spirits)).toMatchObject({
      matched_wine_id: null,
      matched_spirit_id: 'suntory-kakubin',
    })
    expect(matchLabel({ ...base, kind: 'spirit', name_en: null, name_ko: '조니워커 블랙 레이블' }, wines, spirits))
      .toMatchObject({ matched_spirit_id: 'johnnie-walker-black' })
  })
  it('브랜드만 읽혀 여러 제품에 똑같이 맞으면 고르지 않는다', () => {
    expect(matchLabel({ ...base, kind: 'spirit', name_en: 'Johnnie Walker' }, wines, spirits)).toMatchObject({
      matched_wine_id: null,
      matched_spirit_id: null,
    })
  })
  it('품종 이름만으로는 그 품종이 들어간 다른 와인에 붙이지 않는다', () => {
    expect(matchLabel({ ...base, name_en: 'Sauvignon Blanc' }, wines, spirits).matched_wine_id).toBeNull()
    expect(
      matchLabel({ ...base, name_en: 'Kirkland Signature Marlborough Sauvignon Blanc' }, wines, spirits).matched_wine_id,
    ).toBeNull()
  })
  it('읽은 종류에 없으면 다른 종류는 이름이 똑같을 때만 붙인다', () => {
    expect(matchLabel({ ...base, kind: 'spirit', name_en: 'Frontera Cabernet Sauvignon' }, wines, spirits))
      .toMatchObject({ matched_wine_id: 'frontera-cabernet-sauvignon', matched_spirit_id: null })
    // 부분일치로는 다른 종류에 붙이지 않는다 ("Suntory Kakubin Port"는 가쿠빈이 아니다)
    expect(matchLabel({ ...base, kind: 'wine', name_en: 'Suntory Kakubin Port' }, wines, spirits)).toMatchObject({
      matched_wine_id: null,
      matched_spirit_id: null,
    })
  })
  it('DB에 없는 술은 둘 다 null', () => {
    expect(matchLabel({ ...base, kind: 'spirit', name_en: 'Old Parr 12 Year Old' }, wines, spirits)).toMatchObject({
      matched_wine_id: null,
      matched_spirit_id: null,
    })
  })
})

const ingredients = [
  { id: 'gin-tanqueray', name_ko: '탱커레이 진', name_en: 'Tanqueray' },
  { id: 'tonic', name_ko: '토닉워터', name_en: 'Tonic Water' },
]

describe('matchShelf', () => {
  it('커클랜드 일반 보드카는 보드카 재료로, 향 첨가 제품은 미등록으로 둔다', () => {
    const vodka = { id: 'vodka-plain', name_ko: '보드카', name_en: 'Vodka' }
    const r = matchShelf({ bottles: [
      { name_en: 'Kirkland Signature American Vodka Grain', name_ko: null, kind: 'spirit', confidence: 'high' },
      { name_en: '', name_ko: '커클랜드 아메리칸 보드카', kind: 'spirit', confidence: 'high' },
      { name_en: 'Absolut Citron Vodka', name_ko: null, kind: 'spirit', confidence: 'high' },
    ] }, [vodka])
    expect(r.map((item) => item.matched_ingredient_id)).toEqual(['vodka-plain', 'vodka-plain', null])
  })
  it('선반: 영문·한글로 매칭, 못 찾으면 null', () => {
    const r = matchShelf(
      {
        bottles: [
          { name_en: 'Tanqueray London Dry Gin', name_ko: null, kind: 'spirit', confidence: 'high' },
          { name_en: 'Unknown', name_ko: '토닉워터', kind: 'mixer', confidence: 'medium' },
          { name_en: 'Mystery Bottle', name_ko: null, kind: 'other', confidence: 'low' },
        ],
      },
      ingredients,
    )
    expect(r.map((c) => c.matched_ingredient_id)).toEqual(['gin-tanqueray', 'tonic', null])
    expect(r[1].detected_name).toBe('토닉워터')
    expect(r[2]).toMatchObject({ detected_name: 'Mystery Bottle', matched_name: null })
  })
  it('이름으로 못 찾으면 AI가 목록에서 고른 재료를 쓰고, 목록에 없는 id는 버린다', () => {
    const r = matchShelf({ bottles: [
      { name_en: 'Bols Blue Curaçao', name_ko: null, ingredient_id: 'tonic', confidence: 'medium' },
      { name_en: 'Strange Bottle', name_ko: null, ingredient_id: 'made-up-id', confidence: 'high' },
      { name_en: 'Tanqueray', name_ko: null, ingredient_id: 'tonic', confidence: 'high' },
    ] }, ingredients)
    expect(r.map((c) => c.matched_ingredient_id)).toEqual(['tonic', null, 'gin-tanqueray'])
  })
  it('bottles가 없으면 빈 배열', () => {
    expect(matchShelf({}, ingredients)).toEqual([])
  })
  it('name_en·name_ko가 모두 빈 병은 버린다 (첫 재료에 붙지 않음)', () => {
    const r = matchShelf(
      { bottles: [{ name_en: '', name_ko: '', kind: 'other', confidence: 'low' }] },
      ingredients,
    )
    expect(r).toEqual([])
  })
  it('name_ko가 빈 문자열이고 영문이 안 맞으면 매칭 null', () => {
    const r = matchShelf(
      { bottles: [{ name_en: 'Mystery Bottle', name_ko: '', kind: 'other', confidence: 'low' }] },
      ingredients,
    )
    expect(r).toHaveLength(1)
    expect(r[0]).toMatchObject({
      detected_name: 'Mystery Bottle',
      matched_ingredient_id: null,
      matched_name: null,
    })
  })
})
