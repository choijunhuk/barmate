import { describe, expect, it } from 'vitest'
import { matchByName, mergeMenuItems, matchMenuItem, parseMenuItems, type MenuDb, type MenuItem } from './menu'

describe('parseMenuItems', () => {
  it('items가 배열이 아니면 빈 배열', () => {
    expect(parseMenuItems(null)).toEqual([])
    expect(parseMenuItems({})).toEqual([])
    expect(parseMenuItems({ items: 'x' })).toEqual([])
    expect(parseMenuItems({ items: null })).toEqual([])
  })
  it('이름이 없거나 공백이면 버리고, 이름·설명은 trim 후 60자', () => {
    const long = 'a'.repeat(70)
    const r = parseMenuItems({ items: [{ name: '  ' }, { kind: 'wine' }, { name: ` ${long} `, desc: long }] })
    expect(r).toHaveLength(1)
    expect(r[0].name).toBe('a'.repeat(60))
    expect(r[0].desc).toBe('a'.repeat(60))
  })
  it('허용 밖 kind는 other, base·strength는 null, name_ko 공백은 null', () => {
    const [i] = parseMenuItems({ items: [{ name: 'A', name_ko: ' ', kind: 'shot', base: 'sake', strength: 'xx' }] })
    expect(i).toEqual({ name: 'A', name_ko: null, kind: 'other', base: null, sweetness: null, strength: null, price_krw: null, desc: null })
  })
  it('소주·전통주 base를 그대로 받는다', () => {
    const r = parseMenuItems({ items: [{ name: '장수 생막걸리', kind: 'spirit', base: 'traditional' }, { name: '화요 25', kind: 'spirit', base: 'soju_premium' }] })
    expect(r.map((i) => i.base)).toEqual(['traditional', 'soju_premium'])
  })
  it('sweetness는 숫자를 반올림해 1–5만', () => {
    const s = (v: unknown) => parseMenuItems({ items: [{ name: 'A', sweetness: v }] })[0].sweetness
    expect(s(3.6)).toBe(4)
    expect(s(0)).toBeNull()
    expect(s(6)).toBeNull()
    expect(s('3')).toBeNull()
  })
  it('price_krw는 숫자를 반올림해 1,000–1,000,000만 (천 원 단위 "18"은 null)', () => {
    const p = (v: unknown) => parseMenuItems({ items: [{ name: 'A', price_krw: v }] })[0].price_krw
    expect(p(18000)).toBe(18000)
    expect(p(18000.4)).toBe(18000)
    expect(p(18)).toBeNull()
    expect(p(2_000_000)).toBeNull()
    expect(p('18000')).toBeNull()
  })
  it('정규화 이름이 같으면 처음 것만, 최대 40개', () => {
    expect(parseMenuItems({ items: [{ name: 'Negroni' }, { name: ' negroni ' }] })).toHaveLength(1)
    const many = Array.from({ length: 45 }, (_, n) => ({ name: `Drink ${n}` }))
    expect(parseMenuItems({ items: many })).toHaveLength(40)
  })
})

const item = (name: string, extra: Partial<MenuItem> = {}): MenuItem => ({
  name,
  name_ko: null,
  kind: 'cocktail',
  base: null,
  sweetness: null,
  strength: null,
  price_krw: null,
  desc: null,
  ...extra,
})

describe('mergeMenuItems', () => {
  it('기존 순서 유지, 새 이름만 뒤에, 합계 80개', () => {
    const merged = mergeMenuItems([item('A'), item('B')], [item('b'), item('C')])
    expect(merged.map((i) => i.name)).toEqual(['A', 'B', 'C'])

    const prev = Array.from({ length: 70 }, (_, n) => item(`Old ${n}`))
    const next = Array.from({ length: 20 }, (_, n) => item(`New ${n}`))
    const all = mergeMenuItems(prev, next)
    expect(all).toHaveLength(80)
    expect(all[69].name).toBe('Old 69')
    expect(all[79].name).toBe('New 9')
  })
})

describe('matchMenuItem', () => {
  const db: MenuDb = {
    cocktails: [
      { id: 'martini', name_en: 'Martini', name_ko: '마티니', sweetness: 1, base_spirit_category: 'gin' },
      { id: 'espresso-martini', name_en: 'Espresso Martini', name_ko: '에스프레소 마티니', sweetness: 3, base_spirit_category: 'vodka' },
      { id: 'negroni', name_en: 'Negroni', name_ko: '네그로니', sweetness: 2, base_spirit_category: 'gin' },
    ],
    spirits: [{ id: 'negroni-spirit', name_en: 'Negroni Bitter', name_ko: '네그로니 비터', sweetness: 2, category: 'liqueur' }],
    wines: [{ id: 'frontera', name_en: 'Frontera Cabernet Sauvignon', name_ko: '프론테라 카베르네 소비뇽', sweetness: 1 }],
  }
  it('칵테일은 칵테일 목록에서만 찾는다', () => {
    expect(matchMenuItem(item('Negroni', { kind: 'cocktail' }), db)).toEqual({ kind: 'cocktail', id: 'negroni', name_ko: '네그로니' })
  })
  it('정확히 같은 이름이 부분일치보다 먼저', () => {
    expect(matchMenuItem(item('Espresso Martini'), db)?.id).toBe('espresso-martini')
  })
  it('부분일치는 양방향, 한글 이름으로도 찾는다', () => {
    expect(matchMenuItem(item('House Negroni'), db)?.id).toBe('negroni')
    expect(matchMenuItem(item('Signature', { name_ko: '네그로니' }), db)?.id).toBe('negroni')
    expect(matchMenuItem(item('Frontera', { kind: 'wine' }), db)).toEqual({
      kind: 'wine',
      id: 'frontera',
      name_ko: '프론테라 카베르네 소비뇽',
    })
  })
  it('부분일치 후보가 여럿이면 DB 순서가 아니라 더 구체적인 이름', () => {
    // DB 순서로는 Martini가 먼저지만, 메뉴 줄에 Espresso Martini가 통째로 들어 있다
    expect(matchMenuItem(item('House Espresso Martini'), db)?.id).toBe('espresso-martini')
    expect(matchMenuItem(item('Signature', { name_ko: '시그니처 에스프레소 마티니' }), db)?.id).toBe('espresso-martini')
    expect(matchMenuItem(item('House Martini'), db)?.id).toBe('martini')
  })
  it('3글자 미만 이름은 매칭하지 않는다', () => {
    expect(matchMenuItem(item('Ma', { name_ko: '마' }), db)).toBeNull()
  })
  describe('단어 단위 부분일치와 일반 명칭', () => {
    const seed: MenuDb = {
      cocktails: [{ id: 'whisky-sour', name_en: 'Whisky Sour', name_ko: '위스키 사워', sweetness: 2, base_spirit_category: 'whisky' }],
      spirits: [
        { id: 'glenmorangie', name_en: 'Glenmorangie Original 10', name_ko: '글렌모렌지 오리지널 10년', sweetness: 2, category: 'whisky' },
        { id: 'hendricks', name_en: "Hendrick's", name_ko: '헨드릭스', sweetness: 1, category: 'gin' },
      ],
      wines: [
        { id: 'prosecco', name_en: 'Zonin Prosecco', name_ko: '조닌 프로세코', sweetness: 2 },
        { id: 'yellowtail', name_en: 'Yellow Tail Chardonnay', name_ko: '옐로우테일 샤르도네', sweetness: 2 },
      ],
    }
    it('Gin은 original의 부분 문자열에 붙지 않는다', () => {
      expect(matchMenuItem(item('Gin', { kind: 'spirit' }), seed)).toBeNull()
    })
    it('Rose는 프로세코에 붙지 않는다', () => {
      expect(matchMenuItem(item('Rose', { kind: 'wine' }), seed)).toBeNull()
    })
    it('Chardonnay 같은 품종명은 특정 제품에 붙지 않는다', () => {
      expect(matchMenuItem(item('Chardonnay', { kind: 'wine' }), seed)).toBeNull()
      expect(matchMenuItem(item('샤르도네', { kind: 'wine' }), seed)).toBeNull()
    })
    it('Red Wine 같은 색 이름은 이름 끝이 같은 제품에 붙지 않는다', () => {
      const db2: MenuDb = { ...seed, wines: [{ id: 'x', name_en: 'Casa Red Wine', name_ko: '카사 레드 와인', sweetness: 2 }] }
      expect(matchMenuItem(item('Red Wine', { kind: 'wine' }), db2)).toBeNull()
      expect(matchMenuItem(item('레드 와인', { kind: 'wine' }), db2)).toBeNull()
      expect(matchMenuItem(item('Pinot Grigio', { kind: 'wine' }), { ...seed, wines: [{ id: 'y', name_en: 'Santa Pinot Grigio', name_ko: '산타 피노 그리지오', sweetness: 1 }] })).toBeNull()
    })
    it('Sour 같은 칵테일 계열명은 특정 칵테일에 붙지 않는다', () => {
      expect(matchMenuItem(item('Sour', { kind: 'cocktail' }), seed)).toBeNull()
      expect(matchMenuItem(item('사워', { kind: 'cocktail' }), seed)).toBeNull()
    })
    it('브랜드만 적힌 줄은 그 제품에 붙는다', () => {
      expect(matchMenuItem(item('Glenmorangie', { kind: 'spirit' }), seed)?.id).toBe('glenmorangie')
    })
    it('DB 이름이 더 짧아도 단어 단위로 포함되면 붙는다', () => {
      expect(matchMenuItem(item("Hendrick's Gin Tonic", { kind: 'spirit' }), seed)?.id).toBe('hendricks')
    })
    it('메뉴 이름이 일반 명칭이 아니어도 단어 중간에만 겹치면 붙지 않는다', () => {
      expect(matchMenuItem(item('Prose', { kind: 'wine' }), seed)).toBeNull()
    })
  })
  it('beer·non_alcoholic·other는 null', () => {
    for (const kind of ['beer', 'non_alcoholic', 'other'] as const) {
      expect(matchMenuItem(item('Negroni', { kind }), db)).toBeNull()
    }
  })
})

describe('matchByName', () => {
  const spirits = [
    { id: 'jw-red', name_en: 'Johnnie Walker Red Label', name_ko: '조니워커 레드 레이블' },
    { id: 'jw-black', name_en: 'Johnnie Walker Black Label 12 Year Old', name_ko: '조니워커 블랙 레이블 12년' },
    { id: 'tanqueray', name_en: 'Tanqueray London Dry Gin', name_ko: '탱커레이 런던 드라이 진' },
  ]
  it('용량이 붙은 진열대 이름도 제품에 붙는다', () => {
    expect(matchByName(['Johnnie Walker Red Label 1L'], spirits)?.id).toBe('jw-red')
  })
  it('한글 이름, null·빈 이름 섞여도 된다', () => {
    expect(matchByName([null, '', '조니워커 레드 레이블'], spirits)?.id).toBe('jw-red')
  })
  it('일반 명칭이나 3글자 미만은 붙지 않는다', () => {
    expect(matchByName(['Gin'], spirits)).toBeNull()
    expect(matchByName(['진'], spirits)).toBeNull()
  })
  it('못 찾으면 null', () => {
    expect(matchByName(['Jameson'], spirits)).toBeNull()
  })
})
