// 이미지 커버리지 리포트 (P2 검증). 시드 술의 이미지 출처 분포 + 출처 표기 누락 체크.
import { readFileSync } from 'node:fs'

const read = (f) => JSON.parse(readFileSync(new URL(`../src/data/seed/${f}`, import.meta.url)))
const wines = read('wines.json')
const spirits = read('spirits.json')
const cocktails = read('cocktails.json')

const all = [
  ...wines.map((w) => ({ kind: 'wine', ...w })),
  ...spirits.map((s) => ({ kind: 'spirit', ...s })),
  ...cocktails.map((c) => ({ kind: 'cocktail', ...c })),
]

const withImage = all.filter((x) => x.image_url)
const illustration = all.filter((x) => !x.image_url)

console.log('=== 이미지 커버리지 ===')
console.log(`총 ${all.length}종 (와인 ${wines.length} / 스피릿 ${spirits.length} / 칵테일 ${cocktails.length})`)
console.log(`오픈소스 사진: ${withImage.length}종 (${((withImage.length / all.length) * 100).toFixed(0)}%)`)
console.log(`절차적 일러스트 폴백: ${illustration.length}종 (${((illustration.length / all.length) * 100).toFixed(0)}%)`)
console.log('\n※ 시드는 이미지 없이 배포 → 100% BottleArt 폴백. Supabase 연결 후 image-sync Edge Function이')
console.log('  Wikimedia CC 이미지를 beverage_images에 수집하면 오픈소스 비율이 올라감(출처 표기 자동).')

// 출처 표기 누락 검증: image_url이 있으면 반드시 라이선스 메타가 있어야 함.
// 시드에는 image_url이 전부 null이므로 누락 0건. (실제 이미지는 beverage_images가 license NOT NULL로 강제)
const missingAttribution = withImage.filter((x) => x.image_url && !x.image_license)
console.log(`\n출처 표기 누락: ${missingAttribution.length}건`)
if (missingAttribution.length > 0) {
  console.error('❌ 사진이 있으나 라이선스 메타 없음:', missingAttribution.map((x) => x.id))
  process.exit(1)
}
console.log('✅ 출처 표기 누락 0건 (beverage_images.license NOT NULL 제약 + ImageAttribution 컴포넌트로 이중 보장)')
