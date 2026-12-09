import { describe, it, expect } from 'vitest'
import {
  BAR_KINDS,
  BAR_KIND_LABEL,
  parseBarKind,
  isKakaoPlaceUrl,
  isBarPlace,
  kindForSpiritCategory,
} from './barPlace'
import type { SpiritCategory } from '../types'

const valid = {
  kakao_id: '1',
  name: '바',
  address: '서울',
  lat: 37.5,
  lng: 127,
  kind: 'wine',
  place_url: 'https://place.map.kakao.com/1',
}

describe('BAR_KINDS / BAR_KIND_LABEL', () => {
  it('고정 순서와 라벨을 가진다', () => {
    expect(BAR_KINDS).toEqual(['wine', 'cocktail', 'whisky'])
    expect(BAR_KIND_LABEL).toEqual({ wine: '와인바', cocktail: '칵테일바', whisky: '위스키바' })
  })
})

describe('parseBarKind', () => {
  it.each(['wine', 'cocktail', 'whisky'])('%s는 그대로 돌려준다', (k) => {
    expect(parseBarKind(k)).toBe(k)
  })
  it.each(['beer', '', null])('%s는 null이다', (v) => {
    expect(parseBarKind(v)).toBeNull()
  })
})

describe('isKakaoPlaceUrl', () => {
  it.each(['https://place.map.kakao.com/12345', 'http://place.map.kakao.com/1'])('%s는 true', (u) => {
    expect(isKakaoPlaceUrl(u)).toBe(true)
  })
  it.each([
    'javascript:alert(1)',
    'https://evil.example/place.map.kakao.com/',
    'https://place.map.kakao.com.evil.example/1',
    42,
  ])('%s는 false', (u) => {
    expect(isKakaoPlaceUrl(u)).toBe(false)
  })
})

describe('isBarPlace', () => {
  it('유효한 픽스처는 true', () => {
    expect(isBarPlace(valid)).toBe(true)
  })
  it('kakao_id 누락은 false', () => {
    const { kakao_id: _omit, ...rest } = valid
    void _omit
    expect(isBarPlace(rest)).toBe(false)
  })
  it.each([
    { name: '' },
    { lat: '37.5' },
    { lat: NaN },
    { kind: 'beer' },
    { place_url: 'https://example.com/1' },
  ])('잘못된 필드 %j는 false', (patch) => {
    expect(isBarPlace({ ...valid, ...patch })).toBe(false)
  })
  it('null과 배열은 false', () => {
    expect(isBarPlace(null)).toBe(false)
    expect(isBarPlace([])).toBe(false)
  })
})

describe('kindForSpiritCategory', () => {
  it.each(['whisky', 'brandy'] as SpiritCategory[])('%s는 whisky', (c) => {
    expect(kindForSpiritCategory(c)).toBe('whisky')
  })
  it.each(['gin', 'rum', 'vodka', 'tequila', 'liqueur', 'soju_premium', 'other'] as SpiritCategory[])(
    '%s는 cocktail',
    (c) => {
      expect(kindForSpiritCategory(c)).toBe('cocktail')
    },
  )
  it('traditional은 null — 맞는 바 종류가 없다', () => {
    expect(kindForSpiritCategory('traditional')).toBeNull()
  })
})
