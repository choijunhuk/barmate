import type { Ingredient, Spirit } from '../types'
import { spiritIngredientId } from './spiritIngredient'
import { isPlainVodkaName } from './plainVodka'
import { closest } from './typo'

// 가져온 레시피가 따로 쓰는 같은 재료 → 화면에 보여줄 재료. 등록·검색은 한쪽으로 모으고,
// 레시피는 대체 관계(substitutions)가 이어 준다.
export const TWINS: Record<string, string> = {
  'ba-grenadine-syrup': 'grenadine',
  'ba-tonic': 'tonic-water',
  'ba-blended-scotch-whisky': 'whisky-blended-scotch',
  'ba-japanese-whiskey': 'whisky-japanese',
  'ba-baileys-irish-cream': 'irish-cream',
  'ba-jagermeister': 'herbal-liqueur',
}

// '짐빔 위스키'의 '위스키'처럼 넓은 말은 브랜드를 못 찾았을 때만 쓴다
const BROAD = new Set(['ba-whiskey', 'ba-rum', 'ba-tequila', 'ba-coffee', 'ba-egg', 'liqueur-other'])

type NamedIngredient = Pick<Ingredient, 'id' | 'name_ko' | 'name_en'> & { type?: string }

const aliases: Record<string, string[]> = {
  'melon-liqueur': ['미도리', 'Midori', '미도리 멜론'],
  'coffee-liqueur': ['깔루아', '칼루아', 'Kahlúa', 'Kahlua Original', 'Kahlua Coffee Liqueur', '티아 마리아', 'Tia Maria'],
  'irish-cream': ['베일리스', 'Baileys', 'Baileys Original Irish Cream'],
  'cointreau-liqueur': ['코인트로', '쿠앵트로', 'Cointreau'],
  amaretto: ['디사론노', 'Disaronno Originale'],
  'ba-coconut-rum': ['말리부', '말리브', 'Malibu', 'Malibu Coconut Rum'],
  'ba-grand-marnier': ['그랑 마니에', '그랑 마르니에', 'Grand Marnier'],
  'ba-st-germain': ['생제르맹', '생제르망', 'St Germain'],
  'peach-liqueur': ['피치트리', '피치 트리', 'Peachtree', 'De Kuyper Peachtree'],
  'herbal-liqueur': ['예거마이스터', 'Jägermeister'],
  'sweet-vermouth': ['마티니 로쏘', 'Martini Rosso'],
  'gin-botanical': ['헨드릭스', 'Hendricks', '로쿠 진'],
  'ba-cognac': ['헤네시 VSOP', '헤네시 VS', '레미마틴 VSOP'],
  'gin-london-dry': ['봄베이 사파이어', 'Bombay Sapphire', '탱커레이', 'Tanqueray', '비피터', 'Beefeater'],
  'rum-white': ['바카디 화이트', 'Bacardi Superior', '바카디 슈페리어'],
  'whisky-blended-scotch': ['조니워커', '조니워커 블랙', '조니워커 레드', 'Johnnie Walker Black', 'Johnnie Walker Red',
    '시바스 리갈', 'Chivas Regal', '올드파', 'Old Parr', '벨즈', "Bell's", '커티삭', 'Cutty Sark', '블랙서클'],
  'whisky-single-malt': ['발베니', '벌베니', 'Balvenie', '글렌피딕', 'Glenfiddich'],
  'ba-irish-whiskey': ['제임슨', 'Jameson'],
  'whisky-japanese': ['산토리', '산토리 가쿠빈', '가쿠빈', '산토리 가쿠', '니카 프론티어', 'Nikka Frontier'],
  'tennessee-whiskey': ['잭다니엘', '잭다니엘스', 'Jack Daniels'],
  bourbon: ['짐빔', 'Jim Beam', '메이커스', '메이커스 마크', "Maker's Mark", 'Wild Turkey 101'],
  'vodka-plain': ['앱솔루트', 'Absolut', '스미노프 레드', 'Smirnoff No 21'],
  'tonic-water': ['진로 토닉워터', '슈웹스 토닉워터', 'Schweppes Tonic Water', 'Fever Tree Indian Tonic Water'],
  cola: ['코카콜라', 'Coca-Cola', '펩시', 'Pepsi'],
  'lemon-lime-soda': ['칠성사이다', '스프라이트', 'Sprite', '7Up', '세븐업'],
  'angostura-bitters': ['앙고스투라', '앙구스투라', '앙구스트라', 'Angostura'],
  'brandy-vs': ['세인트레미', 'St-Rémy', 'St Remy'],
  'ba-apple-brandy': ['추사', 'Chusa'],
  'ba-overproof-rum': ['론디아즈 151', 'Ron Diaz 151', '바카디 151', 'Bacardi 151'],
  'soju-distilled': ['안동소주', '화요', '일품진로', '문배주', '이도'],
  baijiu: ['연태고량주', '이과두주', '마오타이', '우량예', '수정방', '공부가주'],
  'makgeolli-jangsu': ['달밤장수'],
}

// 브랜드가 아닌 다른 표기·일반 명칭. 찾을 때는 쓰지만 병 이름(브랜드)으로 저장하지 않는다.
const generic: Record<string, string[]> = {
  'melon-liqueur': ['멜론 리큐르', '메론 리큐르'], 'irish-cream': ['아이리시 크림'], 'ba-coconut-rum': ['코코넛 럼'],
  'peach-liqueur': ['피치 리큐르'], 'ba-mezcal': ['메스칼', '메즈칼'], 'ba-beer': ['맥주'], 'ba-sake': ['사케'],
  'ba-irish-whiskey': ['아이리쉬 위스키'], bourbon: ['버번'], 'soda-water': ['클럽 소다', 'Club Soda', '플레인 탄산수'],
  'cranberry-juice': ['크랜베리 주스'], grenadine: ['그라나딘', '그레나딘'],
  'ba-creme-de-cassis': ['크렘드카시스', '크램드카시스', 'Creme de Cassis'],
  'lime-juice': ['라임 주스'], 'lemon-juice': ['레몬 주스'],
  baijiu: ['중국술', '백주', '고량주', '바이주'], 'liqueur-other': ['리큐르'],
}

export function ingredientTerms(item: NamedIngredient) {
  return [item.name_ko, item.name_en, ...(aliases[item.id] ?? []), ...(generic[item.id] ?? [])]
}

export function barName(name: string) {
  return name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC')
    .replace(/리큐어/g, '리큐르').replace(/메론/g, '멜론').replace(/[^\p{L}\p{N}]/gu, '')
}

export function barNames(ingredients: NamedIngredient[], spirits: Spirit[]) {
  const names = new Map<string, Set<string>>()
  const written = new Map<string, string>() // 다듬기 전 표기 — 오타를 고쳐 보여줄 때 쓴다
  const available = new Set(ingredients.map((i) => i.id))
  const byId = new Map(ingredients.map((i) => [i.id, i]))
  let candidates: { key: string; ids: Set<string> }[] | undefined
  function add(name: string, id: string) {
    const key = barName(name)
    if (!key || !available.has(id)) return
    if (!names.has(key)) names.set(key, new Set())
    const twin = TWINS[id]
    names.get(key)!.add(twin && available.has(twin) ? twin : id)
    if (!written.has(key)) written.set(key, name)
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

  // '복숭아 소주'를 복숭아로 읽지 않도록, 일부만 맞춰 볼 때 과일·장식은 뺀다
  const isDecoration = (id: string) => ['other', 'garnish'].includes(byId.get(id)?.type ?? '')

  // 오타로 보이면 고친 이름과 재료. 붙여 쓴 낱말 묶음마다 견줘 가장 가까운 것 하나, 재료가 갈리면 포기.
  function corrected(input: string): { id: string; name: string } | undefined {
    candidates ??= [...names].filter(([, ids]) => ![...ids].some((id) => isDecoration(id) || BROAD.has(id))).map(([key, ids]) => ({ key, ids }))
    const words = input.trim().split(/\s+/).slice(0, 6)
    let best: { hits: { key: string; ids: Set<string> }[]; distance: number; size: number; from: number; to: number } | undefined
    for (let from = 0; from < words.length; from++) {
      for (let to = words.length; to > from; to--) {
        const key = barName(words.slice(from, to).join(''))
        const found = closest(key, candidates)
        if (!found.hits.length) continue
        if (!best || key.length > best.size || (key.length === best.size && found.distance < best.distance)) best = { ...found, size: key.length, from, to }
      }
    }
    if (!best) return undefined
    const ids = new Set(best.hits.flatMap((h) => [...h.ids]))
    if (ids.size !== 1) return undefined
    // 틀린 부분만 바꾸고 나머지 말('조니워커 블루'의 '블루')은 그대로 둔다
    const name = [...words.slice(0, best.from), written.get(best.hits[0].key)!, ...words.slice(best.to)].join(' ')
    return { id: [...ids][0], name }
  }

  // 검색어가 아는 이름을 품고 있으면(예: "짐빔 바번위스키" ⊃ "짐빔") 그 재료를 제안한다. 긴 이름 먼저.
  // 제안일 뿐이라 사용자가 고른다 — 자동 등록(선반 스캔)에는 쓰지 않는다.
  function containing(q: string) {
    return [...names].filter(([name]) => name.length >= 2 && name !== q && q.includes(name))
      .sort(([a], [b]) => b.length - a.length).flatMap(([, ids]) => [...ids])
      .filter((id) => !isDecoration(id))
      .sort((a, b) => Number(BROAD.has(a)) - Number(BROAD.has(b)))
  }

  // label: 사용자가 브랜드·제품명을 다 쳤으면 그 이름(병에 붙일 이름), 재료 이름 그대로거나 일부만 쳤으면 null
  function search(input: string): { id: string; label: string | null }[] {
    const q = barName(input)
    if (!q) return []
    const out = new Map<string, string | null>()
    const brand = (id: string) => brandLabel(input, byId.get(id)!) || null
    const match = exact(input)
    if (match) out.set(match, brand(match))
    else for (const id of containing(q)) if (!out.has(id)) out.set(id, brand(id))
    for (const [name, results] of names) {
      if (name.includes(q)) for (const id of results) if (!out.has(id)) out.set(id, null)
    }
    if (!out.size) {
      const typo = corrected(input)
      if (typo) return [{ id: typo.id, label: brandLabel(typo.name, byId.get(typo.id)) || null }]
    }
    return [...out].map(([id, label]) => ({ id, label }))
  }

  // 목록 붙여넣기용 한 줄 추측. 이름이 정확하거나 아는 이름을 품고 있을 때, 일부만 쳤어도 가리키는
  // 재료가 하나뿐일 때, 아니면 오타로 보일 때 답한다("와인"처럼 여러 종류면 undefined — 사용자가 고른다).
  // fixed: 오타를 고친 이름
  function guess(input: string): { id: string; fixed?: string } | undefined {
    const q = barName(input)
    if (!q) return undefined
    const match = exact(input)
    if (match) return { id: match }
    if (names.has(q)) return undefined
    const known = containing(q)[0]
    if (known && !BROAD.has(known)) return { id: known }
    const partial = new Set([...names].filter(([name]) => name.includes(q)).flatMap(([, ids]) => [...ids]))
    if (partial.size === 1) return { id: [...partial][0] }
    const typo = partial.size ? undefined : corrected(input)
    if (typo) return { id: typo.id, fixed: typo.name }
    return known ? { id: known } : undefined
  }

  return { exact, search, guess }
}

// 병에 붙일 브랜드 이름 — 재료 이름이나 일반 명칭이면(예: "멜론 리큐르", "버번") 브랜드가 아니므로 빈 문자열
export function brandLabel(name: string, ingredient: NamedIngredient | undefined): string {
  const t = name.trim().slice(0, 80)
  const key = barName(t)
  if (!key || (ingredient && [ingredient.name_ko, ingredient.name_en, ...(generic[ingredient.id] ?? [])]
    .some((n) => barName(n) === key))) return ''
  return t
}
