import { describe, expect, it } from 'vitest'
import type { AisleItem } from '../ai/aisle'
import type { MenuTaste, RatedRecord } from '../menuPick'
import type { PriceRecord, UserProfile, Wine } from '../../types'
import { AISLE_PICK_LIMIT, aisleMatch, productKey, rankAisle, type AisleContext, type AisleDb } from './pick'
import type { SeenPrice } from './seenPrices'

const NOW = new Date('2026-12-06T12:00:00+09:00')

const wine = (o: Partial<Wine> & Pick<Wine, 'id' | 'name_ko' | 'name_en'>): Wine => ({
  type: 'white',
  grape_varieties: [],
  country: '',
  region: '',
  vintage_note: '',
  sweetness: 3,
  acidity: 3,
  body: 3,
  tannin: 1,
  abv: 12,
  avg_price_krw: 30000,
  price_tier: 'mid',
  description_ko: '',
  beginner_friendly: false,
  image_url: null,
  serving_temp_min: 8,
  serving_temp_max: 10,
  open_shelf_life_days: 3,
  glass_type: 'white',
  price_note: '',
  ...o,
})

const db: AisleDb = {
  wines: [
    wine({ id: 'chablis', name_ko: '샤블리', name_en: 'Chablis', sweetness: 1, acidity: 4, body: 2 }),
    wine({ id: 'moscato', name_ko: '모스카토 다스티', name_en: "Moscato d'Asti", sweetness: 5, acidity: 2, body: 1 }),
  ],
  spirits: [
    { id: 'jw-red', name_ko: '조니워커 레드 레이블', name_en: 'Johnnie Walker Red Label', sweetness: 2, category: 'whisky' },
    { id: 'balvenie-12', name_ko: '발베니 12년', name_en: 'The Balvenie 12', sweetness: 3, category: 'whisky' },
    { id: 'hendricks', name_ko: '헨드릭스', name_en: "Hendrick's Gin", sweetness: 2, category: 'gin' },
  ],
  cocktails: [],
}

const rec = (channel: PriceRecord['channel'], price: number, date = '2026-11-01'): PriceRecord => ({
  id: `${channel}-${price}`,
  wine_id: null,
  channel,
  price_krw: price,
  recorded_at: date,
  is_sale: false,
  note: '',
})

const prices = new Map<string, PriceRecord[]>([
  [productKey('spirit', 'jw-red'), [rec('lotte', 27300, '2026-05-22'), rec('costco', 26500, '2026-07-07'), rec('dailyshot', 29400)]],
  [productKey('spirit', 'balvenie-12'), [rec('dailyshot', 80000)]],
  [productKey('spirit', 'hendricks'), [rec('emart', 52000)]],
  [productKey('wine', 'chablis'), [rec('dailyshot', 40000)]],
  [productKey('wine', 'moscato'), [rec('emart', 20000)]],
])

const item = (name: string, price: number | null, extra: Partial<AisleItem> = {}): AisleItem => ({
  name,
  name_ko: null,
  kind: 'spirit',
  price_krw: price,
  volume_ml: null,
  ...extra,
})

function taste(o: Partial<MenuTaste> = {}): MenuTaste {
  return {
    kind: { wine: 0, spirit: 0, cocktail: 0 },
    base: {},
    sweetness: null,
    ratedById: new Map<string, RatedRecord>(),
    ratedByName: new Map<string, RatedRecord>(),
    tonightById: new Map<string, RatedRecord>(),
    tonightByName: new Map<string, RatedRecord>(),
    hasSignal: true,
    ...o,
  }
}

// 위스키·스피릿을 자주 마시는 사람
const whiskyLover = () => taste({ kind: { wine: 0, spirit: 4, cocktail: 0 }, base: { whisky: 4 } })

const ctx = (o: Partial<AisleContext> = {}): AisleContext => ({
  db,
  taste: whiskyLover(),
  profile: null,
  here: 'costco',
  prices,
  seen: [],
  now: NOW,
  ...o,
})

const JW_1L = item('Johnnie Walker Red Label', 36900, { volume_ml: 1000 }) // 환산 25,830 → 롯데마트보다 5% 싸요
const BALVENIE = item('The Balvenie 12', 84000) // 데일리샷 +5% → 비슷해요
const HENDRICKS = item("Hendrick's Gin", 50000) // 이마트보다 4% 싸요

describe('애매한 이름 (브랜드만 읽힘)', () => {
  const jwDb: AisleDb = {
    ...db,
    spirits: [
      ...db.spirits,
      { id: 'jw-black', name_ko: '조니워커 블랙 레이블', name_en: 'Johnnie Walker Black Label', sweetness: 2, category: 'whisky' },
    ],
  }

  it('여러 상품에 똑같이 맞으면 어느 상품에도 붙이지 않는다 — DB 순서로 고르지 않는다', () => {
    expect(aisleMatch(item('Johnnie Walker', 30000), jwDb)).toBeNull()
    expect(aisleMatch(item('Johnnie Walker', 30000, { name_ko: '조니워커' }), jwDb)).toBeNull()
    // 이름이 더 구체적이면 그대로 붙는다
    expect(aisleMatch(item('Johnnie Walker Black Label 1L', 50000), jwDb)?.id).toBe('jw-black')
    expect(aisleMatch(item('Johnnie Walker Red', 30000), jwDb)?.id).toBe('jw-red')
  })

  it('애매한 항목은 다른 상품 시세와 비교하지도, 추천하지도 않는다', () => {
    // 레드 레이블로 붙었다면 기록 최저가보다 싸서 "살 만한 술"이 됐을 가격
    const { rows, picks } = rankAisle([item('Johnnie Walker', 20000)], ctx({ db: jwDb }))
    expect(rows[0].match).toBeNull()
    expect(rows[0].compare).toBeNull()
    expect(rows[0].valueReason).toBeNull()
    expect(picks).toEqual([])
  })
})

describe('aisleMatch', () => {
  it('스피릿은 스피릿 DB, 와인은 와인 DB에서만 찾고 맥주·기타는 찾지 않는다', () => {
    expect(aisleMatch(item('Johnnie Walker Red Label 1L', 36900), db)).toEqual({ kind: 'spirit', id: 'jw-red', name_ko: '조니워커 레드 레이블' })
    expect(aisleMatch(item('샤블리', 40000, { kind: 'wine' }), db)?.id).toBe('chablis')
    expect(aisleMatch(item('Chablis', 40000, { kind: 'spirit' }), db)).toBeNull()
    expect(aisleMatch(item('Johnnie Walker Red Label', 36900, { kind: 'beer' }), db)).toBeNull()
  })
})

describe('rankAisle', () => {
  it('취향 점수 + 가격 점수 합으로 고르고, 이유는 가격 1개 + 취향 최대 2개', () => {
    const { rows, picks } = rankAisle([BALVENIE, HENDRICKS, JW_1L], ctx())
    expect(rows).toHaveLength(3)
    // JW: 취향 3.5 + best 3 = 6.5 · 헨드릭스: 2 + 3 = 5 · 발베니: 3.5 + fair 1 = 4.5
    expect(picks.map((r) => r.match?.id)).toEqual(['jw-red', 'hendricks', 'balvenie-12'])
    const jw = picks[0]
    expect(jw.valueReason).toBe('롯데마트보다 5% 싸요')
    expect(jw.reasons).toEqual(['자주 즐기는 스피릿', '좋아하는 위스키'])
    expect(jw.likely).toBe(true)
    expect(jw.compare).toMatchObject({ verdict: 'best', refPrice: 25830, converted: true })
  })

  it('다른 곳이 더 싼(pricier) 술과 전에 ★2 이하로 평가한 술은 고르지 않는다', () => {
    const pricey = item('The Balvenie 12', 95000)
    const t = whiskyLover()
    t.ratedById = new Map([[`spirit:hendricks`, { rating: 2, rank: 0 }]])
    const { rows, picks } = rankAisle([pricey, HENDRICKS, JW_1L], ctx({ taste: t }))
    expect(rows[0].compare?.verdict).toBe('pricier')
    expect(rows[0].likely).toBe(true)
    expect(rows[1].warn).toBe(true)
    expect(picks.map((r) => r.match?.id)).toEqual(['jw-red'])
  })

  it('취향 정보가 없으면 best만 할인 폭이 큰 순서로, 이유는 가격만', () => {
    const moscato = item('Moscato d’Asti', 15000, { kind: 'wine', name_ko: '모스카토 다스티' })
    const { picks } = rankAisle([HENDRICKS, BALVENIE, JW_1L, moscato], ctx({ taste: taste({ hasSignal: false }) }))
    expect(picks.map((r) => r.match?.id)).toEqual(['moscato', 'jw-red', 'hendricks'])
    expect(picks.every((r) => r.reasons.length === 0)).toBe(true)
    expect(picks[0].valueReason).toBe('이마트보다 25% 싸요')
  })

  it('취향 테스트를 마쳤으면 잘 맞는 DB 와인에 보너스와 이유를 준다', () => {
    const profile: UserProfile = {
      user_id: 'u',
      taste_sweetness: 1,
      taste_acidity: 4,
      taste_body: 2,
      taste_adventure: 3,
      budget_default: 50000,
      onboarding_completed: true,
    }
    const items = [item('Chablis', 40000, { kind: 'wine' }), item('Moscato d’Asti', 20000, { kind: 'wine', name_ko: '모스카토 다스티' })]
    const done = rankAisle(items, ctx({ taste: taste(), profile, here: null }))
    expect(done.rows[0]).toMatchObject({ likely: true, reasons: ['취향 테스트 결과와 잘 맞아요'] })
    expect(done.rows[0].valueReason).toBe('기록된 시세 중 최저')
    expect(done.rows[1].likely).toBe(false)
    expect(done.picks[0].match?.id).toBe('chablis')

    const notYet = rankAisle(items, ctx({ taste: taste(), profile: { ...profile, onboarding_completed: false }, here: null }))
    expect(notYet.rows[0].reasons).toEqual([])
    expect(notYet.rows[0].likely).toBe(false)
  })

  it(`최대 ${AISLE_PICK_LIMIT}개`, () => {
    const moscato = item('Moscato d’Asti', 15000, { kind: 'wine', name_ko: '모스카토 다스티' })
    const { picks } = rankAisle([JW_1L, HENDRICKS, moscato, item('The Balvenie 12', 70000)], ctx())
    expect(picks).toHaveLength(AISLE_PICK_LIMIT)
  })

  it('DB에 없는 술·맥주·가격을 못 읽은 술은 비교 없이 목록에만 남는다', () => {
    const { rows, picks } = rankAisle(
      [item('Mystery Craft Gin', 45000), item('Cass', 2500, { kind: 'beer' }), item('Johnnie Walker Red Label', null)],
      ctx(),
    )
    expect(rows.map((r) => r.compare)).toEqual([null, null, null])
    expect(rows.map((r) => r.match?.id ?? null)).toEqual([null, null, 'jw-red'])
    expect(rows[2].valueReason).toBeNull()
    // 진열대는 대부분 같은 종류라 "자주 즐기는 스피릿" 하나로는 배지를 달지 않는다
    expect(rows[0].likely).toBe(false)
    // 가격을 못 읽어도 취향으로는 고를 수 있다
    expect(picks.map((r) => r.match?.id)).toEqual(['jw-red'])
  })

  it('내가 본 가격은 같은 상품 것만 비교에 쓴다', () => {
    const seen: SeenPrice[] = [
      { kind: 'spirit', id: 'balvenie-12', channel: 'traders', price_krw: 70000, volume_ml: null, seen_at: '2026-12-01' },
      { kind: 'spirit', id: 'hendricks', channel: 'traders', price_krw: 30000, volume_ml: null, seen_at: '2026-12-01' },
    ]
    const { rows } = rankAisle([BALVENIE], ctx({ seen }))
    expect(rows[0].compare?.cheapest).toMatchObject({ channel: 'traders', price: 70000, mine: true })
    expect(rows[0].compare?.verdict).toBe('pricier')
  })
})

describe('병 용량이 정해진 상품 (소주 360ml)', () => {
  const sojuDb: AisleDb = {
    ...db,
    spirits: [
      ...db.spirits,
      { id: 'chamisul-fresh', name_ko: '참이슬 후레쉬', name_en: 'Chamisul Fresh', sweetness: 2, category: 'soju_premium', volume_ml: 360 },
    ],
  }
  const sojuPrices = new Map([[productKey('spirit', 'chamisul-fresh'), [rec('emart', 1350)]]])

  it('시세를 그 병 용량 기준으로 비교한다 — 700ml로 환산하지 않는다', () => {
    const { rows } = rankAisle([item('Chamisul Fresh', 1500, { volume_ml: 360 })], ctx({ db: sojuDb, prices: sojuPrices }))
    expect(rows[0].compare).toMatchObject({ refMl: 360, refPrice: 1500, converted: false, verdict: 'pricier' })
  })
})
