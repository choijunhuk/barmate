// 시드 데이터 검증 — Phase 1 게이트. 실패 시 exit 1.
import { readFileSync } from 'node:fs'

const read = (f) => JSON.parse(readFileSync(new URL(`../src/data/seed/${f}`, import.meta.url)))
const wines = read('wines.json')
const prices = read('price_records.json')
const stores = read('stores.json')
const inventory = read('store_inventory.json')
const pairings = read('pairings.json')

const errors = []
const assert = (cond, msg) => { if (!cond) errors.push(msg) }
const count = (arr, fn) => arr.filter(fn).length

// --- wines ---
assert(wines.length >= 60, `wines ${wines.length} < 60`)
const byType = {}
for (const w of wines) byType[w.type] = (byType[w.type] ?? 0) + 1
assert(byType.red >= 20, `red ${byType.red} < 20`)
assert(byType.white >= 15, `white ${byType.white} < 15`)
assert(byType.sparkling >= 12, `sparkling ${byType.sparkling} < 12`)
assert(byType.dessert >= 8, `dessert ${byType.dessert} < 8`)
assert(byType.rose >= 5, `rose ${byType.rose} < 5`)

const band = (lo, hi) => count(wines, (w) => w.avg_price_krw >= lo && w.avg_price_krw < hi)
assert(band(10000, 20000) >= 15, `1만원대 ${band(10000, 20000)} < 15`)
assert(band(20000, 40000) >= 25, `2~3만원대 ${band(20000, 40000)} < 25`)
assert(band(40000, 100000) >= 15, `5만원대(4~9만) ${band(40000, 100000)} < 15`)
assert(count(wines, (w) => w.avg_price_krw >= 100000) >= 5, '10만원+ < 5')

const ids = new Set(wines.map((w) => w.id))
assert(ids.size === wines.length, 'wine id 중복')
for (const w of wines) {
  for (const k of ['sweetness', 'acidity', 'body', 'tannin'])
    assert((w.id.startsWith('xwines-') && w[k] === null) || (Number.isInteger(w[k]) && w[k] >= 1 && w[k] <= 5), `${w.id}.${k} 범위 오류`)
  assert(w.avg_price_krw === null ? w.price_note === '국내 시세 미집계' : w.price_note?.includes('대략'),
    `${w.id} price_note와 시세 상태 불일치`)
}
assert(count(wines, (w) => w.beginner_friendly) >= 25, 'beginner_friendly < 25')

// --- price_records ---
assert(prices.length >= 150, `price_records ${prices.length} < 150`)
for (const p of prices) assert(ids.has(p.wine_id), `price ${p.id} → 없는 wine_id ${p.wine_id}`)
const covered = new Set(prices.map((p) => p.wine_id))
const uncoveredPricedWines = wines.filter((w) => w.avg_price_krw != null && !covered.has(w.id))
assert(uncoveredPricedWines.length === 0, `시세 기록 없는 가격 등록 와인 ${uncoveredPricedWines.length}종`)

// --- stores / inventory ---
assert(stores.length >= 20, `stores ${stores.length} < 20`)
for (const s of stores)
  assert(s.lat > 37 && s.lat < 38 && s.lng > 126 && s.lng < 128, `${s.id} 좌표 서울권 아님`)
const storeIds = new Set(stores.map((s) => s.id))
for (const iv of inventory) {
  assert(storeIds.has(iv.store_id), `inventory → 없는 store ${iv.store_id}`)
  assert(ids.has(iv.wine_id), `inventory → 없는 wine ${iv.wine_id}`)
}

// --- pairings ---
assert(pairings.length >= 100, `pairings ${pairings.length} < 100`)
const specific = pairings.filter((p) => p.match_level === 'specific')
const category = pairings.filter((p) => p.match_level === 'category')
assert(specific.length >= 30, `specific ${specific.length} < 30`)
for (const p of specific) {
  assert(ids.has(p.wine_id), `pairing ${p.id} → 없는 wine_id ${p.wine_id}`)
  assert(p.match_score >= 4, `specific ${p.id} match_score ${p.match_score} < 4`)
}
for (const p of category) assert(!!p.wine_type, `category ${p.id}에 wine_type 없음`)
const korean = count(pairings, (p) => p.food_category === '한식')
assert(korean / pairings.length >= 0.5, `한식 비중 ${((korean / pairings.length) * 100).toFixed(0)}% < 50%`)

// --- report ---
console.log('=== 시드 검증 ===')
console.log(`wines: ${wines.length}`, byType)
console.log(
  `가격대: 1만원대 ${band(10000, 20000)} / 2~3만 ${band(20000, 40000)} / 4~9만 ${band(40000, 100000)} / 10만+ ${count(wines, (w) => w.avg_price_krw >= 100000)}`,
)
console.log(`price_records: ${prices.length} (커버 와인 ${covered.size})`)
console.log(`stores: ${stores.length}, inventory: ${inventory.length}`)
console.log(
  `pairings: ${pairings.length} (specific ${specific.length} / category ${category.length}, 한식 ${korean} = ${((korean / pairings.length) * 100).toFixed(0)}%)`,
)
if (errors.length) {
  console.error(`\n❌ ${errors.length}건 실패:`)
  for (const e of errors) console.error(' -', e)
  process.exit(1)
}
console.log('\n✅ 전체 통과')

// ===== BarMate 확장 검증 =====
const spirits = read('spirits.json')
const spiritPrices = read('spirit_prices.json')
const spiritInv = read('spirit_store_inventory.json')
const ingredients = read('ingredients.json')
const cocktails = read('cocktails.json')
const recipes = read('cocktail_ingredients.json')
const subs = read('substitutions.json')
const spiritPairings = read('spirit_pairings.json')

const errors2 = []
const assert2 = (cond, msg) => { if (!cond) errors2.push(msg) }

// spirits
assert2(spirits.length + wines.length >= 2540, '주류 카탈로그 2,540종 미만')
const sBy = {}
for (const s of spirits) sBy[s.category] = (sBy[s.category] ?? 0) + 1
assert2(sBy.whisky >= 25, `whisky ${sBy.whisky} < 25`)
const spiritIds = new Set(spirits.map((s) => s.id))
for (const s of spirits) {
  if (s.id.startsWith('open-')) {
    assert2(/^https:\/\//.test(s.source_url ?? '') && s.abv > 0 && s.abv <= 100, `${s.id} 제품 출처/도수 오류`)
    assert2(s.avg_price_krw === null && s.price_tier === null, `${s.id} 미집계 가격 오류`)
  }
  // 병 용량·일 단위 기한은 선택 필드 — 있으면 상식적인 범위여야 한다
  if (s.volume_ml !== undefined) assert2(Number.isInteger(s.volume_ml) && s.volume_ml >= 100 && s.volume_ml <= 3000, `${s.id} volume_ml ${s.volume_ml}`)
  if (s.open_shelf_life_days !== undefined)
    assert2(Number.isInteger(s.open_shelf_life_days) && s.open_shelf_life_days >= 1 && s.open_shelf_life_days <= 60, `${s.id} open_shelf_life_days ${s.open_shelf_life_days}`)
}
assert2(spiritIds.size === spirits.length, 'spirit id 중복')
for (const p of spiritPrices) assert2(spiritIds.has(p.spirit_id), `spirit_price → 없는 ${p.spirit_id}`)
for (const iv of spiritInv) {
  assert2(spiritIds.has(iv.spirit_id), `spirit_inv → 없는 ${iv.spirit_id}`)
  assert2(storeIds.has(iv.store_id), `spirit_inv → 없는 매장 ${iv.store_id}`)
}

// ingredients / cocktails / recipes
assert2(ingredients.length >= 80, `ingredients ${ingredients.length} < 80`)
const ingIds = new Set(ingredients.map((i) => i.id))
assert2(ingIds.size === ingredients.length, 'ingredient id 중복')
for (const i of ingredients)
  if (i.spirit_id) assert2(spiritIds.has(i.spirit_id), `ingredient ${i.id} → 없는 spirit ${i.spirit_id}`)

assert2(cocktails.length >= 400, `cocktails ${cocktails.length} < 400`)
const cocktailIds = new Set(cocktails.map((c) => c.id))
assert2(cocktailIds.size === cocktails.length, 'cocktail id 중복')
const requiredCocktails = ['gin-tonic','whisky-highball','negroni','old-fashioned','mojito','margarita','daiquiri','manhattan','whiskey-sour','moscow-mule','cuba-libre','aperol-spritz']
for (const rc of requiredCocktails) assert2(cocktailIds.has(rc), `고정 칵테일 id 누락: ${rc}`)

const pantry = new Set(ingredients.filter((i) => i.is_pantry_item).map((i) => i.id))
const recipeByCocktail = new Map()
const recipeKeys = new Set()
const recipeUnits = new Set(['ml', 'dash', 'piece', 'tsp', 'filled', 'barspoon', 'g', 'sprig', 'leaf', 'slice', 'drop'])
for (const r of recipes) {
  assert2(cocktailIds.has(r.cocktail_id), `recipe → 없는 칵테일 ${r.cocktail_id}`)
  assert2(ingIds.has(r.ingredient_id), `recipe → 없는 재료 ${r.ingredient_id}`)
  const key = `${r.cocktail_id}/${r.ingredient_id}`
  assert2(!recipeKeys.has(key), `recipe 재료 중복 ${key}`)
  recipeKeys.add(key)
  assert2(Number.isFinite(r.amount) && r.amount > 0 && recipeUnits.has(r.unit), `recipe 계량 오류 ${key}`)
  if (!recipeByCocktail.has(r.cocktail_id)) recipeByCocktail.set(r.cocktail_id, [])
  recipeByCocktail.get(r.cocktail_id).push(r)
}
for (const c of cocktails) {
  const rows = recipeByCocktail.get(c.id) ?? []
  assert2(rows.filter((r) => !r.is_optional).length >= 2, `${c.id} 필수 재료 < 2`)
  if (c.source_url) {
    assert2(/^https:\/\//.test(c.source_url) && c.steps_ko?.every((s) => s.trim()) && c.steps_ko.length > 0,
      `${c.id} 출처 또는 만드는 법 누락`)
  }
}

// E1 게이트: 필수 재료(팬트리 제외) 3개 이하 칵테일 15+
const easy = cocktails.filter((c) => {
  const req = (recipeByCocktail.get(c.id) ?? []).filter((r) => !r.is_optional && !pantry.has(r.ingredient_id))
  return req.length <= 3
})
assert2(easy.length >= 15, `재료 3개 이하 칵테일 ${easy.length} < 15`)

// 대체재: FK + 자기참조 + 고아(레시피에 안 쓰이는 노드) 없음
assert2(subs.length >= 50, `substitutions ${subs.length} < 50`)
const usedInRecipes = new Set(recipes.map((r) => r.ingredient_id))
for (const s of subs) {
  assert2(ingIds.has(s.original_id) && ingIds.has(s.substitute_id), `sub FK 오류 ${s.original_id}→${s.substitute_id}`)
  assert2(s.original_id !== s.substitute_id, `sub 자기참조 ${s.original_id}`)
  assert2(usedInRecipes.has(s.original_id) || usedInRecipes.has(s.substitute_id),
    `sub 고아 노드: ${s.original_id}→${s.substitute_id} 둘 다 레시피 미사용`)
}

// 스피릿 페어링
assert2(spiritPairings.length >= 45, `spirit_pairings ${spiritPairings.length} < 45`)
const spSpecific = spiritPairings.filter((p) => p.match_level === 'specific')
assert2(spSpecific.length >= 30, `spirit specific ${spSpecific.length} < 30`)
for (const p of spiritPairings) {
  if (p.match_level === 'specific') {
    const refs = [p.spirit_id, p.cocktail_id].filter(Boolean)
    assert2(refs.length === 1, `${p.id} specific ref ${refs.length}개`)
    if (p.spirit_id) assert2(spiritIds.has(p.spirit_id), `${p.id} → 없는 spirit`)
    if (p.cocktail_id) assert2(cocktailIds.has(p.cocktail_id), `${p.id} → 없는 cocktail`)
  } else {
    assert2(!!p.spirit_category, `${p.id} category에 spirit_category 없음`)
  }
}

console.log('\n=== BarMate 시드 ===')
console.log(`spirits: ${spirits.length}`, sBy, `| prices ${spiritPrices.length}, inv ${spiritInv.length}`)
console.log(`ingredients: ${ingredients.length}, cocktails: ${cocktails.length} (3재료 이하 ${easy.length}), recipes: ${recipes.length}`)
console.log(`substitutions: ${subs.length}, spirit_pairings: ${spiritPairings.length} (specific ${spSpecific.length})`)
if (errors2.length) {
  console.error(`\n❌ BarMate ${errors2.length}건 실패:`)
  for (const e of errors2) console.error(' -', e)
  process.exit(1)
}
console.log('✅ BarMate 통과')
