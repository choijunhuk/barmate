import { describe, expect, it } from 'vitest'
import { AISLE_SYSTEM, aisleKey, mergeAisleItems, parseAisleItems, type AisleItem } from './aisle'

const item = (name: string, extra: Partial<AisleItem> = {}): AisleItem => ({
  name,
  name_ko: null,
  kind: 'spirit',
  price_krw: null,
  volume_ml: null,
  ...extra,
})

describe('AISLE_SYSTEM', () => {
  it('가격표 짝이 불확실하면 null, 단위가격 금지, JSON만', () => {
    expect(AISLE_SYSTEM).toContain('확실하지 않으면 null')
    expect(AISLE_SYSTEM).toContain('단위가격')
    expect(AISLE_SYSTEM).toContain('JSON 외 텍스트 금지')
  })
})

describe('parseAisleItems', () => {
  it('items가 배열이 아니면 빈 배열', () => {
    expect(parseAisleItems(null)).toEqual([])
    expect(parseAisleItems({ items: 'x' })).toEqual([])
  })
  it('이름 없는 항목은 버리고, 허용 밖 kind는 other', () => {
    const r = parseAisleItems({ items: [{ kind: 'wine' }, { name: ' ', kind: 'wine' }, { name: 'Kloud', kind: 'soda' }, null] })
    expect(r).toEqual([item('Kloud', { kind: 'other' })])
  })
  it('가격은 1,000–5,000,000원 정수만, 용량은 50–5,000ml만', () => {
    const r = parseAisleItems({
      items: [
        { name: 'A', kind: 'spirit', price_krw: 36900.4, volume_ml: 1000 },
        { name: 'B', kind: 'spirit', price_krw: 36.9, volume_ml: 10 },
        { name: 'C', kind: 'wine', price_krw: '19900', volume_ml: 9000 },
        { name: 'D', kind: 'wine', price_krw: Number.NaN, volume_ml: 750 },
      ],
    })
    expect(r.map((i) => [i.price_krw, i.volume_ml])).toEqual([
      [36900, 1000],
      [null, null],
      [null, null],
      [null, 750],
    ])
  })
  it('이름·용량이 같은 중복은 한 번만, 용량이 다르면 둘 다', () => {
    const r = parseAisleItems({
      items: [
        { name: 'Johnnie Walker Red', kind: 'spirit', volume_ml: 700 },
        { name: 'johnnie  walker red', kind: 'spirit', volume_ml: 700 },
        { name: 'Johnnie Walker Red', kind: 'spirit', volume_ml: 1000 },
      ],
    })
    expect(r.map((i) => i.volume_ml)).toEqual([700, 1000])
  })
  it('한 장에서 최대 30개', () => {
    const r = parseAisleItems({ items: Array.from({ length: 40 }, (_, n) => ({ name: `Bottle ${n}`, kind: 'wine' })) })
    expect(r).toHaveLength(30)
  })
})

describe('mergeAisleItems', () => {
  it('앞 목록 순서를 지키고 같은 상품(이름+용량)은 건너뛴다', () => {
    const prev = [item('Jameson', { volume_ml: 700 })]
    const next = [item('JAMESON', { volume_ml: 700 }), item('Jameson', { volume_ml: 1000 }), item('Monkey Shoulder')]
    expect(mergeAisleItems(prev, next).map(aisleKey)).toEqual(['jameson|700', 'jameson|1000', 'monkey shoulder|'])
  })
  it('합친 목록은 60개까지', () => {
    const prev = Array.from({ length: 55 }, (_, n) => item(`Old ${n}`))
    const next = Array.from({ length: 10 }, (_, n) => item(`New ${n}`))
    const all = mergeAisleItems(prev, next)
    expect(all).toHaveLength(60)
    expect(all[59].name).toBe('New 4')
  })
})
