// Supabase 실 DB에 시드 삽입 (service_role 키 필요 — 서버/CI에서만 실행)
// 사용: SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/seed-supabase.mjs
import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'

const url = process.env.SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) {
  console.error('SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY 환경변수 필요')
  process.exit(1)
}
const sb = createClient(url, key)
const read = (f) => JSON.parse(readFileSync(new URL(`../src/data/seed/${f}`, import.meta.url)))

const tables = [
  ['wines', read('wines.json')],
  ['spirits', read('spirits.json')],
  ['cocktails', read('cocktails.json')],
  ['mixers_and_ingredients', read('ingredients.json')],
  ['cocktail_ingredients', read('cocktail_ingredients.json')],
  ['ingredient_substitutions', read('substitutions.json')],
  ['price_records', read('price_records.json')],
  ['price_records', read('spirit_prices.json')],
  ['stores', read('stores.json')],
  ['store_inventory', read('store_inventory.json'), 'store_id,wine_id'],
  ['store_inventory', read('spirit_store_inventory.json'), 'store_id,spirit_id'],
  ['pairings', read('pairings.json')],
  ['pairings', read('spirit_pairings.json')],
]

const batchSize = 500
for (const [table, rows, onConflict] of tables) {
  for (let start = 0; start < rows.length; start += batchSize) {
    const batch = rows.slice(start, start + batchSize)
    const { error } = await sb.from(table).upsert(batch, { onConflict, defaultToNull: false })
    if (error) {
      console.error(`❌ ${table} (행 ${start + 1}–${start + batch.length}):`, error.message)
      process.exit(1)
    }
  }
  console.log(`✅ ${table}: ${rows.length} rows`)
}
console.log('시드 완료. 검증: node scripts/verify-seed.mjs (로컬 JSON 기준)')
