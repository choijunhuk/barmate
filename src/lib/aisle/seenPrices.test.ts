import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SEEN_KEY, SEEN_LIMIT, clearSeenPrices, loadSeenPrices, rememberSeenPrices, type SeenPrice } from './seenPrices'

const NOW = new Date('2026-12-06T12:00:00+09:00')

const seen = (id: string, extra: Partial<SeenPrice> = {}): SeenPrice => ({
  kind: 'spirit',
  id,
  channel: 'costco',
  price_krw: 30000,
  volume_ml: null,
  seen_at: '2026-12-06',
  ...extra,
})

beforeEach(() => localStorage.clear())
afterEach(() => vi.restoreAllMocks())

describe('seenPrices', () => {
  it('저장한 가격을 다시 읽는다', () => {
    rememberSeenPrices([seen('jw-red', { volume_ml: 1000, price_krw: 36900 })], NOW)
    expect(loadSeenPrices(NOW)).toEqual([seen('jw-red', { volume_ml: 1000, price_krw: 36900 })])
  })

  it('같은 상품·같은 채널은 새 가격으로 덮어쓰고, 다른 채널은 따로 둔다', () => {
    rememberSeenPrices([seen('jw-red', { price_krw: 30000, seen_at: '2026-12-01' })], NOW)
    rememberSeenPrices([seen('jw-red', { price_krw: 28000 }), seen('jw-red', { channel: 'traders', price_krw: 27500 })], NOW)
    const all = loadSeenPrices(NOW)
    expect(all).toHaveLength(2)
    expect(all.find((s) => s.channel === 'costco')?.price_krw).toBe(28000)
    expect(all.find((s) => s.channel === 'traders')?.price_krw).toBe(27500)
  })

  it(`최대 ${SEEN_LIMIT}개 — 넘치면 오래된 것부터 버린다`, () => {
    const old = Array.from({ length: SEEN_LIMIT }, (_, n) => seen(`old-${n}`, { seen_at: '2026-11-01' }))
    rememberSeenPrices(old, NOW)
    rememberSeenPrices([seen('new-1'), seen('new-2')], NOW)
    const all = loadSeenPrices(NOW)
    expect(all).toHaveLength(SEEN_LIMIT)
    expect(all.slice(0, 2).map((s) => s.id)).toEqual(['new-1', 'new-2'])
    expect(all.some((s) => s.id === 'old-299')).toBe(false)
  })

  it('1년이 지난 가격은 읽을 때 버린다', () => {
    localStorage.setItem(SEEN_KEY, JSON.stringify([seen('a', { seen_at: '2025-12-01' }), seen('b', { seen_at: '2025-12-07' })]))
    expect(loadSeenPrices(NOW).map((s) => s.id)).toEqual(['b'])
  })

  it('깨진 JSON·모양이 틀린 항목은 무시한다', () => {
    localStorage.setItem(SEEN_KEY, '{nope')
    expect(loadSeenPrices(NOW)).toEqual([])
    localStorage.setItem(
      SEEN_KEY,
      JSON.stringify([
        seen('ok'),
        { ...seen('bad-channel'), channel: 'amazon' },
        { ...seen('bad-price'), price_krw: -1 },
        { ...seen('bad-date'), seen_at: 'yesterday' },
        { ...seen(''), id: '' },
        'x',
      ]),
    )
    expect(loadSeenPrices(NOW).map((s) => s.id)).toEqual(['ok'])
  })

  it('저장소가 막혀도 예외를 내지 않는다', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota')
    })
    expect(() => rememberSeenPrices([seen('a')], NOW)).not.toThrow()
    expect(() => clearSeenPrices()).not.toThrow()
  })

  it('지우면 빈 목록', () => {
    rememberSeenPrices([seen('a')], NOW)
    clearSeenPrices()
    expect(loadSeenPrices(NOW)).toEqual([])
    expect(localStorage.getItem(SEEN_KEY)).toBeNull()
  })
})
