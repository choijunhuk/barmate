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
    assert(Number.isInteger(w[k]) && w[k] >= 1 && w[k] <= 5, `${w.id}.${k} 범위 오류`)
  assert(w.price_note?.includes('대략'), `${w.id} price_note에 대략적 시세 문구 없음`)
}
assert(count(wines, (w) => w.beginner_friendly) >= 25, 'beginner_friendly < 25')

// --- price_records ---
assert(prices.length >= 150, `price_records ${prices.length} < 150`)
for (const p of prices) assert(ids.has(p.wine_id), `price ${p.id} → 없는 wine_id ${p.wine_id}`)
const covered = new Set(prices.map((p) => p.wine_id))
assert(covered.size === wines.length, `시세 없는 와인 ${wines.length - covered.size}종`)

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
