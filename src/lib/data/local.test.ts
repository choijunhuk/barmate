import { describe, it, expect, beforeEach } from 'vitest'
import { localProvider as local } from './local'
import type { BarPlace } from '../../types'

const base = {
  wine_id: null,
  custom_wine_name: '테스트',
  rating: 4,
  one_liner: '좋았다',
  photo_url: null,
  drank_at: '2026-12-06',
  opened_at: null,
  tags: [],
}

const place: BarPlace = {
  kakao_id: '1',
  name: '바',
  address: '서울',
  lat: 37.5,
  lng: 127,
  kind: 'wine',
  place_url: 'https://place.map.kakao.com/1',
}

describe('local cellar place', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('place를 저장하고 다시 읽는다', async () => {
    await local.addCellarEntry({ ...base, place })
    const entries = await local.listCellarEntries()
    expect(entries[0].place).toEqual(place)
  })

  it('place를 넣지 않으면 키가 없다', async () => {
    await local.addCellarEntry(base)
    const entries = await local.listCellarEntries()
    expect('place' in entries[0]).toBe(false)
  })
})

describe('local cellar damaged data', () => {
  beforeEach(() => localStorage.clear())

  it.each(['{broken', '{}'])('keeps unreadable stored data intact after every mutation', async (raw) => {
    localStorage.setItem('winemate.cellar', raw)
    await expect(local.listCellarEntries()).rejects.toThrow('다이어리 데이터를 읽을 수 없어요')
    await expect(local.addCellarEntry(base)).rejects.toThrow('다이어리 데이터를 읽을 수 없어요')
    await expect(local.updateCellarEntry('entry', { one_liner: 'changed' })).rejects.toThrow('다이어리 데이터를 읽을 수 없어요')
    await expect(local.deleteCellarEntry('entry')).rejects.toThrow('다이어리 데이터를 읽을 수 없어요')
    expect(localStorage.getItem('winemate.cellar')).toBe(raw)
  })
})
