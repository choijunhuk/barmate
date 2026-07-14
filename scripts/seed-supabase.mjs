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

// price_note는 wines 테이블 default와 중복이지만 명시 유지
const tables = [
  ['wines', read('wines.json')],
  ['price_records', read('price_records.json')],
  ['stores', read('stores.json')],
  ['store_inventory', read('store_inventory.json')],
  ['pairings', read('pairings.json')],
]

for (const [table, rows] of tables) {
  const { error } = await sb.from(table).upsert(rows)
  if (error) {
    console.error(`❌ ${table}:`, error.message)
    process.exit(1)
  }
  console.log(`✅ ${table}: ${rows.length} rows`)
}
console.log('시드 완료. 검증: node scripts/verify-seed.mjs (로컬 JSON 기준)')
