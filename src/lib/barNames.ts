import type { Ingredient, Spirit } from '../types'
import { spiritIngredientId } from './spiritIngredient'
import { isPlainVodkaName } from './plainVodka'

type NamedIngredient = Pick<Ingredient, 'id' | 'name_ko' | 'name_en'>

const aliases: Record<string, string[]> = {
  'melon-liqueur': ['미도리', 'Midori', '미도리 멜론', '멜론 리큐르', '메론 리큐르'],
  'coffee-liqueur': ['깔루아', '칼루아', 'Kahlúa', 'Kahlua Original', 'Kahlua Coffee Liqueur', '티아 마리아', 'Tia Maria'],
  'irish-cream': ['베일리스', 'Baileys', 'Baileys Original Irish Cream', '아이리시 크림'],
  'cointreau-liqueur': ['코인트로', '쿠앵트로', 'Cointreau'],
  amaretto: ['디사론노', 'Disaronno Originale'],
  'ba-coconut-rum': ['말리부', 'Malibu', 'Malibu Coconut Rum', '코코넛 럼'],
  'ba-grand-marnier': ['그랑 마니에', '그랑 마르니에', 'Grand Marnier'],
  'ba-st-germain': ['생제르맹', '생제르망', 'St Germain'],
  'peach-liqueur': ['피치트리', '피치 트리', 'Peachtree', 'De Kuyper Peachtree', '피치 리큐르'],
  'herbal-liqueur': ['예거마이스터', 'Jägermeister'],
  'sweet-vermouth': ['마티니 로쏘', 'Martini Rosso'],
  'gin-botanical': ['헨드릭스', 'Hendricks', '로쿠 진'],
  'ba-cognac': ['헤네시 VSOP', '헤네시 VS', '레미마틴 VSOP'],
  'ba-irish-whiskey': ['제임슨', 'Jameson'],
  'ba-mezcal': ['메스칼', '메즈칼'],
  'ba-beer': ['맥주'], 'ba-sake': ['사케'],
  'gin-london-dry': ['봄베이 사파이어', 'Bombay Sapphire', '탱커레이', 'Tanqueray', '비피터', 'Beefeater'],
  'rum-white': ['바카디 화이트', 'Bacardi Superior', '바카디 슈페리어'],
  'whisky-blended-scotch': ['조니워커 블랙', '조니워커 레드', 'Johnnie Walker Black', 'Johnnie Walker Red'],
  'whisky-japanese': ['산토리 가쿠빈', '가쿠빈', '산토리 가쿠'],
  'tennessee-whiskey': ['잭다니엘', '잭다니엘스', 'Jack Daniels'],
  bourbon: ['짐빔', '메이커스 마크', 'Wild Turkey 101', '버번'],
  'vodka-plain': ['앱솔루트', 'Absolut', '스미노프 레드', 'Smirnoff No 21'],
  'tonic-water': ['진로 토닉워터', '슈웹스 토닉워터', 'Schweppes Tonic Water', 'Fever Tree Indian Tonic Water'],
  'soda-water': ['클럽 소다', 'Club Soda', '플레인 탄산수'],
  cola: ['코카콜라', 'Coca-Cola', '펩시', 'Pepsi'],
  'lime-juice': ['라임 주스'], 'lemon-juice': ['레몬 주스'],
}

export function ingredientTerms(item: NamedIngredient) {
  return [item.name_ko, item.name_en, ...(aliases[item.id] ?? [])]
}

function barName(name: string) {
  return name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC')
    .replace(/리큐어/g, '리큐르').replace(/메론/g, '멜론').replace(/[^\p{L}\p{N}]/gu, '')
}

export function barNames(ingredients: NamedIngredient[], spirits: Spirit[]) {
  const names = new Map<string, Set<string>>()
  const available = new Set(ingredients.map((i) => i.id))
  function add(name: string, id: string) {
    const key = barName(name)
    if (!key || !available.has(id)) return
    if (!names.has(key)) names.set(key, new Set())
    names.get(key)!.add(id)
  }
  for (const item of ingredients) {
    for (const name of ingredientTerms(item)) add(name, item.id)
  }
  for (const spirit of spirits) {
    const id = spiritIngredientId(spirit)
    if (id) {
      add(spirit.name_ko, id)
      add(spirit.name_en, id)
    }
  }

  function exact(name: string) {
    const ids = names.get(barName(name))
    if (ids) return ids.size === 1 ? [...ids][0] : undefined
    if (/ london dry gin$/i.test(name)) {
      const brand = names.get(barName(name.replace(/ london dry gin$/i, '')))
      if (brand?.size === 1) return [...brand][0]
    }
    if (available.has('vodka-plain') && isPlainVodkaName(name)) return 'vodka-plain'
    return undefined
  }

  function search(input: string) {
    const q = barName(input)
    if (!q) return []
    const ids = new Set<string>()
    const match = exact(input)
    if (match) ids.add(match)
    for (const [name, results] of names) {
      if (name.includes(q)) for (const id of results) ids.add(id)
    }
    return [...ids]
  }

  return { exact, search }
}
