import { describe, expect, it } from 'vitest'
import { mergeRecords, parseBackup, type Backup } from './backup'

const empty: Backup = {
  format: 'barmate-v1', cellar: [], bar: [], photos: {}, ratings: {}, prices: [],
  alerts: [], restock: [], profile: null,
}
const bottle = { id: 'a', ingredient_id: 'gin-dry', user_id: 'local-user', note: '',
  amount_left: 'full' as const, opened_at: null, purchased_price_krw: null, remaining_ml: 230 }

describe('기기 백업', () => {
  it('같은 파일을 다시 복원해도 재료와 별점은 현재 기기 우선', () => {
    const incoming = parseBackup(JSON.stringify({ ...empty, bar: [bottle], ratings: { 'spirit:gin': 1 } }))
    const local = { ...empty, bar: [{ ...bottle, id: 'b', remaining_ml: 85 }], ratings: { 'spirit:gin': 5 } }
    const merged = mergeRecords(local, incoming)
    expect(merged.bar).toEqual(local.bar)
    expect(merged.ratings).toEqual(local.ratings)
    expect(mergeRecords(merged, incoming)).toEqual(merged)
  })
  it('같은 재료의 다른 브랜드 병은 둘 다 복원한다', () => {
    const blue = { ...bottle, id: 'blue', label: '조니워커 블루' }
    const incoming = parseBackup(JSON.stringify({ ...empty, bar: [blue] }))
    const merged = mergeRecords({ ...empty, bar: [{ ...bottle, label: '조니워커 블랙' }] }, incoming)
    expect(merged.bar.map((b) => b.label)).toEqual(['조니워커 블랙', '조니워커 블루'])
    const unnamed = parseBackup(JSON.stringify({ ...empty, bar: [{ ...bottle, id: 'plain' }] }))
    expect(mergeRecords(merged, unnamed).bar).toHaveLength(2)
  })
  it.each([
    { bar: [{ ...bottle, label: 3 }] }, { bar: [{ ...bottle, label: 'x'.repeat(81) }] },
    { format: 'other' }, { ratings: { 'wine:a': 9 } }, { photos: { 'wine:a': 'https://example.org/1.jpg' } },
    { cellar: [null] }, { bar: [{ ...bottle, remaining_ml: -1 }] }, { prices: [false] },
  ])('잘못된 값은 쓰기 전에 거부한다 %o', (patch) => {
    expect(() => parseBackup(JSON.stringify({ ...empty, ...patch }))).toThrow()
  })
})
