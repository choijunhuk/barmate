// 번들 사이즈 예산 (P4). 초기 로드 JS gzip 합이 예산 초과면 CI 경고.
// gzip(전송 크기)이 로드 성능의 실측 기준. 시드 JSON은 로컬 모드 한정(Supabase 배포 시 미번들).
import { readFileSync, readdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

const BUDGET_KB = 250
const DIST = new URL('../dist/', import.meta.url)

let html
try {
  html = readFileSync(new URL('index.html', DIST), 'utf8')
} catch {
  console.error('dist/index.html 없음 — 먼저 vite build를 실행하세요')
  process.exit(1)
}

// index.html이 즉시 로드하는 entry 스크립트(모듈 프리로드 포함)
const entry = [...html.matchAll(/assets\/([\w.-]+\.js)/g)].map((m) => m[1])
const seen = new Set()
let raw = 0
let gz = 0
for (const f of entry) {
  if (seen.has(f)) continue
  seen.add(f)
  const buf = readFileSync(new URL(`assets/${f}`, DIST))
  raw += buf.length
  gz += gzipSync(buf).length
}

const gzKb = gz / 1024
const totalJs = readdirSync(new URL('assets/', DIST)).filter((f) => f.endsWith('.js')).length

console.log('=== 번들 예산 ===')
console.log(`초기 로드 청크: ${seen.size} (전체 ${totalJs} 청크로 코드 스플리팅)`)
console.log(`초기 JS: raw ${(raw / 1024).toFixed(1)}KB / gzip ${gzKb.toFixed(1)}KB (예산 ${BUDGET_KB}KB gzip)`)

if (gzKb > BUDGET_KB) {
  console.error(`::warning::초기 로드 gzip ${gzKb.toFixed(1)}KB > 예산 ${BUDGET_KB}KB`)
  // CI는 경고만(브리프: 초과 시 경고). exit 0 유지
} else {
  console.log(`✅ 예산 내 (여유 ${(BUDGET_KB - gzKb).toFixed(1)}KB)`)
}
