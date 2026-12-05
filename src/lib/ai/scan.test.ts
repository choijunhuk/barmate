import { describe, expect, it } from 'vitest'
import { matchLabel, type LabelAiResult } from './label'
import { matchShelf } from './shelf'

const wines = [{ id: 'frontera-cabernet-sauvignon', name_en: 'Frontera Cabernet Sauvignon' }]
const spirits = [{ id: 'suntory-kakubin', name_en: 'Suntory Kakubin' }]
const base: LabelAiResult = {
  found: true,
  kind: 'wine',
  name_en: 'Concha y Toro FRONTERA Cabernet Sauvignon 2022',
  name_ko: null,
  grape: 'Cabernet Sauvignon',
  category: null,
  country: 'Chile',
  confidence: 'high',
}

describe('matchLabel', () => {
  it('와인 라벨은 wines에서 대소문자 무시 부분일치', () => {
    expect(matchLabel(base, wines, spirits)).toMatchObject({
      matched_wine_id: 'frontera-cabernet-sauvignon',
      matched_spirit_id: null,
    })
  })
  it('스피릿은 spirits에서만 찾는다', () => {
    const r = matchLabel({ ...base, kind: 'spirit', name_en: 'Kakubin' }, wines, spirits)
    expect(r).toMatchObject({ matched_wine_id: null, matched_spirit_id: 'suntory-kakubin' })
  })
  it('found=false나 name_en 없음은 매칭 안 함', () => {
    expect(matchLabel({ ...base, found: false }, wines, spirits).matched_wine_id).toBeNull()
    expect(matchLabel({ ...base, name_en: null }, wines, spirits).matched_wine_id).toBeNull()
  })
  it('공백뿐인 name_en은 매칭 안 함', () => {
    expect(matchLabel({ ...base, name_en: '  ' }, wines, spirits)).toMatchObject({
      matched_wine_id: null,
      matched_spirit_id: null,
    })
    expect(
      matchLabel({ ...base, kind: 'spirit', name_en: '  ' }, wines, spirits),
    ).toMatchObject({ matched_wine_id: null, matched_spirit_id: null })
  })
})

const ingredients = [
  { id: 'gin-tanqueray', name_ko: '탱커레이 진', name_en: 'Tanqueray' },
  { id: 'tonic', name_ko: '토닉워터', name_en: 'Tonic Water' },
]

describe('matchShelf', () => {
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
