import { describe, expect, it } from 'vitest'
import { barNames, brandLabel } from './barNames'
import { matchShelf } from './ai/shelf'
import { spiritIngredientId } from './spiritIngredient'
import ingredients from '../data/seed/ingredients.json'
import catalog from '../data/seed/spirits.json'
import type { Spirit } from '../types'

const spirits = catalog as Spirit[]
const names = barNames(ingredients, spirits)
describe('브랜드와 재료 통합 검색', () => {
  it.each([
    ['미도리', 'melon-liqueur'], ['멜론리큐르', 'melon-liqueur'], ['Midori', 'melon-liqueur'],
    ['커클랜드 아메리카 보드카', 'vodka-plain'], ['Kahlua', 'coffee-liqueur'], ['깔루아', 'coffee-liqueur'],
    ['베일리스', 'irish-cream'], ['피치트리', 'peach-liqueur'], ['말리부', 'ba-coconut-rum'],
    ['봄베이 사파이어', 'gin-london-dry'], ['짐빔', 'bourbon'], ['잭 다니엘스', 'tennessee-whiskey'],
    ['Hennessy VSOP', 'ba-cognac'], ['라프로익 10년', 'scotch-peated'], ['패트론 실버', 'tequila-blanco'],
    ['바카디 카르타 블랑카', 'rum-white'], ['참이슬 후레쉬', 'soju-chamisul'],
    ['진로 토닉워터', 'tonic-water'], ['코카 콜라', 'cola'], ['생제르맹', 'ba-st-germain'],
  ])('%s → %s', (input, expected) => {
    expect(names.search(input)[0].id).toBe(expected)
    const [bottle] = matchShelf({ bottles: [{ name_ko: input, name_en: '', kind: 'spirit', confidence: 'high' }] }, ingredients, spirits)
    expect(bottle.matched_ingredient_id).toBe(expected)
  })
  it('칵테일이나 모호한 브랜드를 임의 등록하지 않는다', () => {
    for (const name of ['미도리 사워', '커클랜드', 'Vodka Martini', 'Absolut Raspberri Vodka', '베일리스 애플파이']) {
      expect(names.exact(name)).toBeUndefined()
    }
  })
  it('브랜드 이름으로 찾으면 그 이름을 병 이름으로, 재료 이름이나 일부만 치면 이름 없이', () => {
    expect(names.search('미도리')[0]).toEqual({ id: 'melon-liqueur', label: '미도리' })
    expect(names.search('멜론리큐르')[0]).toEqual({ id: 'melon-liqueur', label: null })
    expect(names.search('미도')[0]).toEqual({ id: 'melon-liqueur', label: null })
    expect(names.search('버번')[0]).toEqual({ id: 'bourbon', label: null })
    expect(names.search('클럽 소다')[0]).toEqual({ id: 'soda-water', label: null })
  })
  it.each([
    ['짐빔 바번위스키', 'bourbon'], ['제임슨 위스키', 'ba-irish-whiskey'], ['바카디 화이트럼', 'rum-white'],
    ['볼스 블루큐라소', 'ba-blue-curacao'], ['조니워커 블루', 'whisky-blended-scotch'],
    ['커클랜드 런던 드라이진', 'gin-london-dry'], ['지록스 그라나딘', 'grenadine'],
  ])('브랜드에 말을 더 붙여 쳐도 재료를 제안하고 친 이름을 병 이름으로 — %s', (input, expected) => {
    expect(names.search(input)[0]).toEqual({ id: expected, label: input })
  })
  it.each([
    ['조옥화 안동소주', 'soju-distilled'], ['이도', 'soju-distilled'], ['화요 41', 'soju-distilled'],
    ['중국술', 'baijiu'], ['연태고량주', 'baijiu'], ['Kanade 리큐르 체리블라썸', 'liqueur-other'],
    ['볼스 블루큐라소', 'ba-blue-curacao'], ['추사40', 'ba-apple-brandy'], ['산토리', 'whisky-japanese'], ['맥주', 'ba-beer'],
  ])('붙여넣은 이름의 종류를 맞춘다 — %s → %s', (input, expected) => {
    expect(names.guess(input)).toEqual({ id: expected })
  })
  it.each([
    ['론디이즈151', 'ba-overproof-rum', '론디아즈 151'], ['크림베리주스', 'cranberry-juice', '크랜베리주스'],
    ['론디이즈 151 럼', 'ba-overproof-rum', '론디아즈 151 럼'], ['제임스 위스키', 'ba-irish-whiskey', '제임슨 위스키'],
    ['조니워거 블루', 'whisky-blended-scotch', '조니워커 블루'],
    ['베일리수', 'irish-cream', '베일리스'],
  ])('오타를 고쳐 준다 — %s → %s', (input, id, fixed) => {
    expect(names.guess(input)).toEqual({ id, fixed })
  })
  it('같은 재료의 다른 이름은 한 재료로 모은다', () => {
    expect(names.exact('예거마이스터')).toBe('herbal-liqueur')
    expect(names.exact('Grenadine Syrup')).toBe('grenadine')
  })
  it('검색 결과가 없을 때만 오타를 고쳐 제안한다', () => {
    expect(names.search('론디이즈151')).toEqual([{ id: 'ba-overproof-rum', label: '론디아즈 151' }])
    expect(names.search('크림베리주스')).toEqual([{ id: 'cranberry-juice', label: null }])
  })
  it('종류가 여럿이거나 모르는 이름은 추측하지 않는다', () => {
    for (const name of ['와인', '복숭아 소주맛', '모르는술', '이두', '', '!!']) expect(names.guess(name)).toBeUndefined()
  })
  it('재료 이름과 같은 병 이름은 브랜드로 치지 않는다', () => {
    const melon = ingredients.find((i) => i.id === 'melon-liqueur')
    expect(brandLabel('Melon Liqueur', melon)).toBe('')
    expect(brandLabel(' 미도리 ', melon)).toBe('미도리')
  })
  it('카탈로그의 모든 자동 연결은 실제 레시피 재료를 가리킨다', () => {
    const ids = new Set(ingredients.map((i) => i.id))
    const mapped = spirits.map(spiritIngredientId).filter((id) => id !== undefined)
    expect(mapped.filter((id) => !ids.has(id))).toEqual([])
  })
})
