import { describe, it, expect } from 'vitest'
import type { CellarEntry, UserProfile } from '../types'
import type { MenuDb, MenuItem } from './ai/menu'
import { computeMenuTaste, rankMenu, MENU_PICK_LIMIT, type MenuTaste, type RatedRecord } from './menuPick'

const db: MenuDb = {
  wines: [
    { id: 'chablis', name_ko: '샤블리', name_en: 'Chablis', sweetness: 1 },
    { id: 'moscato', name_ko: '모스카토', name_en: 'Moscato', sweetness: 5 },
  ],
  spirits: [{ id: 'yamazaki', name_ko: '야마자키', name_en: 'Yamazaki', sweetness: 2, category: 'whisky' }],
  cocktails: [
    { id: 'negroni', name_ko: '네그로니', name_en: 'Negroni', sweetness: 4, base_spirit_category: 'gin' },
    { id: 'mojito', name_ko: '모히토', name_en: 'Mojito', sweetness: 3, base_spirit_category: 'rum' },
  ],
}

let seq = 0
function entry(o: Partial<CellarEntry> & { rating: number }): CellarEntry {
  seq += 1
  return {
    id: `e${seq}`,
    user_id: 'u',
    wine_id: null,
    custom_wine_name: null,
    one_liner: '',
    photo_url: null,
    drank_at: '2026-01-01',
    opened_at: null,
    tags: [],
    ...o,
  }
}

const profile = (o: Partial<UserProfile> = {}): UserProfile => ({
  user_id: 'u',
  taste_sweetness: 3,
  taste_acidity: 3,
  taste_body: 3,
  taste_adventure: 3,
  budget_default: 50000,
  onboarding_completed: true,
  ...o,
})

// 목록 순서가 최신순 (rank 0이 가장 최근)
const ratings = (pairs: [string, number][]): Map<string, RatedRecord> =>
  new Map(pairs.map(([key, rating], rank) => [key, { rating, rank }]))

function taste(o: Partial<MenuTaste> = {}): MenuTaste {
  return {
    kind: { wine: 0, spirit: 0, cocktail: 0 },
    base: {},
    sweetness: null,
    ratedById: new Map(),
    ratedByName: new Map(),
    tonightById: new Map(),
    tonightByName: new Map(),
    hasSignal: true,
    ...o,
  }
}

function item(o: Partial<MenuItem> & { name: string }): MenuItem {
  return { name_ko: null, kind: 'other', base: null, sweetness: null, strength: null, price_krw: null, desc: null, ...o }
}

describe('computeMenuTaste', () => {
  it('가중치: ★4+는 2, ★3은 1, ★2 이하는 0', () => {
    const t = computeMenuTaste(
      [
        entry({ cocktail_id: 'negroni', rating: 5 }),
        entry({ cocktail_id: 'mojito', rating: 4 }),
        entry({ wine_id: 'chablis', rating: 3 }),
        entry({ spirit_id: 'yamazaki', rating: 2 }),
      ],
      null,
      db,
    )
    expect(t.kind).toEqual({ cocktail: 4, wine: 1, spirit: 0 })
    expect(t.base).toEqual({ gin: 2, rum: 2 })
  })

  it('최근 30개만 본다 (drank_at 최신순)', () => {
    const recent = Array.from({ length: 30 }, (_, i) =>
      entry({ wine_id: 'chablis', rating: 5, drank_at: `2026-02-${String(i + 1).padStart(2, '0')}` }),
    )
    const oldest = entry({ cocktail_id: 'negroni', rating: 5, drank_at: '2025-01-01' })
    const t = computeMenuTaste([oldest, ...recent], null, db)
    expect(t.kind.cocktail).toBe(0)
    expect(t.base.gin).toBeUndefined()
    expect(t.kind.wine).toBe(60)
  })

  it('DB에 없는 id와 직접 입력은 종류·베이스에 안 센다', () => {
    const t = computeMenuTaste(
      [
        entry({ wine_id: 'ghost', rating: 5 }),
        entry({ spirit_id: 'ghost', rating: 5 }),
        entry({ cocktail_id: 'ghost', rating: 5 }),
        entry({ custom_wine_name: '집 와인', rating: 5 }),
      ],
      null,
      db,
    )
    expect(t.kind).toEqual({ cocktail: 0, wine: 0, spirit: 0 })
    expect(t.base).toEqual({})
    expect(t.sweetness).toBeNull()
    expect(t.hasSignal).toBe(true) // 평가 기록은 있다
  })

  it('선호 단맛: 기록 가중평균 → 온보딩 완료 프로필 → null', () => {
    const mixed = [entry({ cocktail_id: 'negroni', rating: 5 }), entry({ wine_id: 'chablis', rating: 3 })]
    expect(computeMenuTaste(mixed, profile({ taste_sweetness: 1 }), db).sweetness).toBe(3) // (4*2+1*1)/3
    expect(computeMenuTaste([], profile({ taste_sweetness: 2 }), db).sweetness).toBe(2)
    expect(computeMenuTaste([], profile({ onboarding_completed: false }), db).sweetness).toBeNull()
    expect(computeMenuTaste([], null, db).sweetness).toBeNull()
  })

  it('평가 기록은 창 제한 없이 가장 최근 평점', () => {
    const recent = Array.from({ length: 30 }, (_, i) =>
      entry({ wine_id: 'chablis', rating: 5, drank_at: `2026-02-${String(i + 1).padStart(2, '0')}` }),
    )
    const t = computeMenuTaste(
      [
        entry({ cocktail_id: 'negroni', rating: 2, drank_at: '2024-01-01' }),
        entry({ cocktail_id: 'negroni', rating: 5, drank_at: '2025-01-01' }),
        entry({ custom_wine_name: '  House  Red ', rating: 4, drank_at: '2023-01-01' }),
        ...recent,
      ],
      null,
      db,
    )
    expect(t.ratedById.get('cocktail:negroni')?.rating).toBe(5)
    expect(t.ratedByName.get('네그로니')?.rating).toBe(5)
    expect(t.ratedByName.get('house red')?.rating).toBe(4)
    expect(t.ratedById.get('wine:chablis')?.rating).toBe(5)
  })

  it('기록·프로필이 없으면 hasSignal false', () => {
    expect(computeMenuTaste([], null, db).hasSignal).toBe(false)
    expect(computeMenuTaste([], profile({ onboarding_completed: false }), db).hasSignal).toBe(false)
    expect(computeMenuTaste([], profile(), db).hasSignal).toBe(true)
  })
})

describe('rankMenu', () => {
  it('전에 ★5 준 술: +6, 이유 첫 조각 "전에 ★5 줬어요"', () => {
    const t = taste({ ratedById: ratings([['cocktail:negroni', 5]]) })
    const { rows } = rankMenu([item({ name: '네그로니', kind: 'cocktail' })], t, db)
    expect(rows[0].pastRating).toBe(5)
    expect(rows[0].score).toBe(6)
    expect(rows[0].reasons[0]).toBe('전에 ★5 줬어요')
  })

  it('영문 메뉴 이름도 DB 매칭으로 한글 기록의 평점을 찾는다', () => {
    const t = computeMenuTaste([entry({ cocktail_id: 'negroni', rating: 5 })], null, db)
    const { rows } = rankMenu([item({ name: 'Negroni', kind: 'cocktail' })], t, db)
    expect(rows[0].match?.id).toBe('negroni')
    expect(rows[0].pastRating).toBe(5)
  })

  it('★2 이하는 추천에서 빠지고 pastRating은 남는다', () => {
    const t = taste({
      kind: { wine: 0, spirit: 0, cocktail: 4 },
      ratedById: ratings([['cocktail:negroni', 2]]),
    })
    const { rows, picks } = rankMenu([item({ name: '네그로니', kind: 'cocktail' })], t, db)
    expect(rows[0].pastRating).toBe(2)
    expect(picks).toEqual([])
  })

  it('warn은 평점이 있고 ★2 이하일 때만', () => {
    const t = taste({ ratedByName: ratings([['bad', 2], ['ok', 3]]) })
    const { rows } = rankMenu([item({ name: 'Bad' }), item({ name: 'Ok' }), item({ name: 'New one' })], t, db)
    expect(rows.map((r) => r.warn)).toEqual([true, false, false])
  })

  it('영문 이름(name_en)으로도 과거 평점을 찾는다 — AI가 종류를 잘못 읽어도', () => {
    const t = computeMenuTaste([entry({ cocktail_id: 'negroni', rating: 5 })], null, db)
    expect(t.ratedByName.get('negroni')?.rating).toBe(5)
    const { rows } = rankMenu([item({ name: 'Negroni', kind: 'other' })], t, db)
    expect(rows[0].match).toBeNull()
    expect(rows[0].pastRating).toBe(5)
  })

  it('★3은 점수·이유 없이 제외도 안 한다', () => {
    const t = taste({ ratedByName: ratings([['mystery', 3]]), sweetness: 3 })
    const { rows, picks } = rankMenu([item({ name: 'Mystery', sweetness: 3 })], t, db)
    expect(rows[0].pastRating).toBe(3)
    expect(rows[0].score).toBe(1) // 단맛만
    expect(rows[0].reasons).toEqual(['단맛이 취향에 맞아요'])
    expect(picks).toHaveLength(1)
  })

  it('가장 즐기는 종류는 +2와 이유, 다른 종류는 +0.5만', () => {
    const t = taste({ kind: { wine: 1, spirit: 0, cocktail: 3 } })
    const { rows } = rankMenu(
      [
        item({ name: 'x cocktail', kind: 'cocktail' }),
        item({ name: 'x wine', kind: 'wine' }),
        item({ name: 'x spirit', kind: 'spirit' }),
        item({ name: 'x beer', kind: 'beer' }),
      ],
      t,
      db,
    )
    expect(rows.map((r) => r.score)).toEqual([2, 0.5, 0, 0])
    expect(rows[0].reasons).toEqual(['자주 즐기는 칵테일'])
    expect(rows[1].reasons).toEqual([])
  })

  it('종류 점수가 최댓값과 같으면 모두 top', () => {
    const t = taste({ kind: { wine: 2, spirit: 0, cocktail: 2 } })
    const { rows } = rankMenu([item({ name: 'a1 c', kind: 'cocktail' }), item({ name: 'a1 w', kind: 'wine' })], t, db)
    expect(rows.map((r) => r.score)).toEqual([2, 2])
    expect(rows[1].reasons).toEqual(['자주 즐기는 와인'])
  })

  it('베이스: 칵테일은 "좋아하는 진 베이스", 스피릿은 "좋아하는 위스키"', () => {
    const t = taste({ base: { gin: 2, whisky: 2 } })
    const { rows } = rankMenu(
      [item({ name: 'gin cocktail', kind: 'cocktail', base: 'gin' }), item({ name: 'malt', kind: 'spirit', base: 'whisky' })],
      t,
      db,
    )
    expect(rows[0].reasons).toEqual(['좋아하는 진 베이스'])
    expect(rows[1].reasons).toEqual(['좋아하는 위스키'])
    expect(rows.map((r) => r.score)).toEqual([1.5, 1.5])
  })

  it('단맛 차이 1 이하 +1 이유, 3 이상 −2', () => {
    const t = taste({ sweetness: 3 })
    const { rows } = rankMenu(
      [
        item({ name: 'close', sweetness: 4 }),
        item({ name: 'mid', sweetness: 5 }),
        item({ name: 'far', sweetness: 3 }),
      ],
      taste({ sweetness: 1.5 }),
      db,
    )
    // 1.5 대비: 4 → 차이 2.5(0), 5 → 3.5(−2), 3 → 1.5(0)
    expect(rows.map((r) => r.score)).toEqual([0, -2, 0])
    const near = rankMenu([item({ name: 'near', sweetness: 4 }), item({ name: 'far', sweetness: 1 })], t, db).rows
    expect(near[0].score).toBe(1)
    expect(near[0].reasons).toEqual(['단맛이 취향에 맞아요'])
    expect(near[1].score).toBe(0) // 차이 2
    const gap = rankMenu([item({ name: 'gap', sweetness: 5 })], taste({ sweetness: 2 }), db).rows[0]
    expect(gap.score).toBe(-2)
    expect(gap.reasons).toEqual([])
  })

  it('이유는 표 순서로 최대 2개, 점수는 전부 반영', () => {
    const t = taste({
      kind: { wine: 0, spirit: 0, cocktail: 3 },
      base: { gin: 2 },
      sweetness: 4,
      ratedById: ratings([['cocktail:negroni', 5]]),
    })
    const { rows } = rankMenu([item({ name: '네그로니', kind: 'cocktail', base: 'gin', sweetness: 4 })], t, db)
    expect(rows[0].reasons).toEqual(['전에 ★5 줬어요', '자주 즐기는 칵테일'])
    expect(rows[0].score).toBe(10.5)
  })

  it('추천은 상위 3개, 동점은 메뉴 순서', () => {
    expect(MENU_PICK_LIMIT).toBe(3)
    const t = taste({
      kind: { wine: 0, spirit: 0, cocktail: 3 },
      ratedByName: ratings([
        ['aaa', 4],
        ['bbb', 4],
        ['ccc', 4],
        ['ddd', 4],
      ]),
    })
    const items = [
      item({ name: 'AAA' }),
      item({ name: 'BBB' }),
      item({ name: 'CCC' }),
      item({ name: 'DDD' }),
      item({ name: 'EEE', kind: 'cocktail' }),
    ]
    const { rows, picks } = rankMenu(items, t, db)
    expect(rows.map((r) => r.index)).toEqual([0, 1, 2, 3, 4])
    expect(picks.map((r) => r.item.name)).toEqual(['AAA', 'BBB', 'CCC'])
  })

  it('이유가 없거나 점수 1 미만이면 추천 아님', () => {
    const t = taste({ kind: { wine: 3, spirit: 0, cocktail: 0 }, base: { gin: 2 }, sweetness: 2 })
    const { picks } = rankMenu(
      [
        item({ name: 'plain' }), // 신호 없음
        item({ name: 'x cocktail', kind: 'cocktail' }), // 0 (cocktail 점수 0)
        item({ name: 'x wine2', kind: 'wine' }), // top → 2, 이유 있음
        item({ name: 'x gin', kind: 'cocktail', base: 'gin', sweetness: 5 }), // 1.5 − 2 = −0.5, 이유는 있음
      ],
      t,
      db,
    )
    expect(picks.map((r) => r.item.name)).toEqual(['x wine2'])
  })

  it('hasSignal false면 추천은 빈 배열, rows는 전부', () => {
    const t = taste({ hasSignal: false, ratedByName: ratings([['aaa', 5]]) })
    const { rows, picks } = rankMenu([item({ name: 'AAA' }), item({ name: 'BBB' })], t, db)
    expect(rows).toHaveLength(2)
    expect(picks).toEqual([])
  })
})

describe('오늘 마신 술', () => {
  const NIGHT = new Date(2026, 11, 6, 21, 0) // 12월 6일 밤 9시 (로컬)
  const AFTER_MIDNIGHT = new Date(2026, 11, 7, 1, 30) // 12월 7일 새벽 1시 30분
  const NEGRONI = item({ name: 'Negroni', kind: 'cocktail', base: 'gin' })

  it('오늘 기록한 술은 기본으로 추천에서 빠지고, 행에는 drankTonight가 남는다', () => {
    const t = computeMenuTaste([entry({ cocktail_id: 'negroni', rating: 5, drank_at: '2026-12-06' })], null, db, NIGHT)
    const { rows, picks } = rankMenu([NEGRONI], t, db)
    expect(rows[0].drankTonight).toBe(true)
    expect(rows[0].pastRating).toBe(5)
    expect(picks).toEqual([])
  })

  it('includeTonight면 추천에 들고, 이유는 "오늘 ★5 줬어요"', () => {
    const t = computeMenuTaste([entry({ cocktail_id: 'negroni', rating: 5, drank_at: '2026-12-06' })], null, db, NIGHT)
    const { picks } = rankMenu([NEGRONI], t, db, { includeTonight: true })
    expect(picks).toHaveLength(1)
    expect(picks[0].reasons[0]).toBe('오늘 ★5 줬어요')
  })

  it('새벽 6시 전에는 어제 기록도 오늘 밤으로 본다 (자정을 넘긴 술자리)', () => {
    const t = computeMenuTaste([entry({ cocktail_id: 'negroni', rating: 5, drank_at: '2026-12-06' })], null, db, AFTER_MIDNIGHT)
    expect(rankMenu([NEGRONI], t, db).rows[0].drankTonight).toBe(true)
  })

  it('6시가 지나면 어제 기록은 "전에"로 남고 추천에 든다', () => {
    const t = computeMenuTaste([entry({ cocktail_id: 'negroni', rating: 5, drank_at: '2026-12-05' })], null, db, NIGHT)
    const { rows, picks } = rankMenu([NEGRONI], t, db)
    expect(rows[0].drankTonight).toBe(false)
    expect(picks[0].reasons[0]).toBe('전에 ★5 줬어요')
  })

  it('직접 입력한 이름으로 오늘 기록한 술도 이름으로 찾는다', () => {
    const t = computeMenuTaste(
      [entry({ custom_wine_name: '얼그레이 하이볼', rating: 5, drank_at: '2026-12-06' })],
      null,
      db,
      NIGHT,
    )
    const { rows, picks } = rankMenu([item({ name: 'Earl Grey Highball', name_ko: '얼그레이 하이볼', kind: 'cocktail' })], t, db)
    expect(rows[0].drankTonight).toBe(true)
    expect(picks).toEqual([])
  })

  it('시각이 붙은 drank_at도 날짜 부분으로 판단한다', () => {
    const t = computeMenuTaste([entry({ cocktail_id: 'negroni', rating: 5, drank_at: '2026-12-06T20:10:00' })], null, db, NIGHT)
    expect(rankMenu([NEGRONI], t, db).rows[0].drankTonight).toBe(true)
  })

  it('오늘 ★2 준 술은 warn이면서 drankTonight', () => {
    const t = computeMenuTaste([entry({ cocktail_id: 'negroni', rating: 2, drank_at: '2026-12-06' })], null, db, NIGHT)
    const { rows } = rankMenu([NEGRONI], t, db, { includeTonight: true })
    expect(rows[0].warn).toBe(true)
    expect(rows[0].drankTonight).toBe(true)
  })

  it('DB 기록보다 나중에 직접 입력한 평점이 이긴다 (오늘 밤이 아니어도)', () => {
    const LATER = new Date(2026, 11, 8, 21, 0)
    const NEGRONI_KO = item({ name: 'Negroni', name_ko: '네그로니', kind: 'cocktail', base: 'gin' })
    const newerByName = computeMenuTaste(
      [
        entry({ cocktail_id: 'negroni', rating: 5, drank_at: '2026-12-05' }),
        entry({ custom_wine_name: '네그로니', rating: 1, drank_at: '2026-12-06' }),
      ],
      null,
      db,
      LATER,
    )
    const r = rankMenu([NEGRONI_KO], newerByName, db).rows[0]
    expect(r.pastRating).toBe(1)
    expect(r.warn).toBe(true)
    expect(r.reasons).not.toContain('전에 ★5 줬어요')

    // 반대로 DB 기록이 더 최근이면 DB 평점
    const newerById = computeMenuTaste(
      [
        entry({ custom_wine_name: '네그로니', rating: 1, drank_at: '2026-12-05' }),
        entry({ cocktail_id: 'negroni', rating: 5, drank_at: '2026-12-06' }),
      ],
      null,
      db,
      LATER,
    )
    expect(rankMenu([NEGRONI_KO], newerById, db).rows[0].pastRating).toBe(5)
  })

  it('오늘 이름으로 ★2, 예전에 id로 ★5면 오늘 평점이 기준 — "오늘 ★5"로 올리지 않는다', () => {
    const t = computeMenuTaste(
      [
        entry({ custom_wine_name: 'Negroni', rating: 2, drank_at: '2026-12-06' }),
        entry({ cocktail_id: 'negroni', rating: 5, drank_at: '2026-07-01' }),
      ],
      null,
      db,
      NIGHT,
    )
    const { rows, picks } = rankMenu([NEGRONI], t, db, { includeTonight: true })
    expect(rows[0].drankTonight).toBe(true)
    expect(rows[0].pastRating).toBe(2)
    expect(rows[0].warn).toBe(true)
    expect(rows[0].reasons).not.toContain('오늘 ★5 줬어요')
    expect(picks).toEqual([])
  })

  it('경계: 새벽 5시 59분까지는 어제 기록이 오늘 밤, 6시 정각부터는 아니다', () => {
    const yesterday = [entry({ cocktail_id: 'negroni', rating: 5, drank_at: '2026-12-06' })]
    const at559 = computeMenuTaste(yesterday, null, db, new Date(2026, 11, 7, 5, 59))
    const at600 = computeMenuTaste(yesterday, null, db, new Date(2026, 11, 7, 6, 0))
    expect(rankMenu([NEGRONI], at559, db).rows[0].drankTonight).toBe(true)
    expect(rankMenu([NEGRONI], at600, db).rows[0].drankTonight).toBe(false)
  })

  it('해가 바뀌는 새벽에도 전날(12월 31일) 기록을 오늘 밤으로 본다', () => {
    const t = computeMenuTaste(
      [entry({ cocktail_id: 'negroni', rating: 5, drank_at: '2026-12-31' })],
      null,
      db,
      new Date(2027, 0, 1, 0, 30),
    )
    expect(rankMenu([NEGRONI], t, db).rows[0].drankTonight).toBe(true)
  })

  it('UTC가 아니라 기기 로컬 날짜로 판단한다 (KST 아침 8시는 UTC로 전날 23시)', () => {
    // 테스트는 TZ=Asia/Seoul로 고정된다 (vite.config.ts test.env). UTC 날짜로 계산하면 12월 6일 기록이 "오늘"이 된다.
    expect(new Date(2026, 11, 7, 8, 0).getTimezoneOffset()).toBe(-540) // 고정이 풀리면 이 테스트가 의미를 잃으므로 먼저 확인
    const t = computeMenuTaste(
      [entry({ cocktail_id: 'negroni', rating: 5, drank_at: '2026-12-06' })],
      null,
      db,
      new Date(2026, 11, 7, 8, 0),
    )
    expect(rankMenu([NEGRONI], t, db).rows[0].drankTonight).toBe(false)
  })
})
