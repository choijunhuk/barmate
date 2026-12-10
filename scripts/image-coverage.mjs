// 이미지 커버리지 리포트 (P2 검증). 시드 술의 이미지 출처 분포 + 출처 표기 누락 체크.
import { readFileSync } from 'node:fs'

const read = (f) => JSON.parse(readFileSync(new URL(`../src/data/seed/${f}`, import.meta.url)))
const wines = read('wines.json')
const spirits = read('spirits.json')
const cocktails = read('cocktails.json')
const imageMetadata = read('beverage_images.json')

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
console.log('\nWikimedia Commons 원본 페이지와 라이선스는 beverage_images.json에 기록돼 있어요.')

// 출처 표기 누락 검증: 로컬 사진 URL과 시드 메타데이터가 일대일로 맞아야 한다.
const metadataByImage = new Map(imageMetadata.map((m) => [m.url, m]))
const missingAttribution = withImage.filter((x) => {
  const meta = metadataByImage.get(x.image_url)
  return !meta || meta[`${x.kind}_id`] !== x.id || !meta.author || !meta.license || !meta.source_page_url
})
const orphanMetadata = imageMetadata.filter((m) => !withImage.some((x) => x.image_url === m.url))
console.log(`\n출처 표기 누락: ${missingAttribution.length}건`)
if (missingAttribution.length > 0 || orphanMetadata.length > 0) {
  console.error('❌ 사진이 있으나 라이선스 메타 없음:', missingAttribution.map((x) => x.id))
  console.error('❌ 사용하지 않는 사진 메타데이터:', orphanMetadata.map((x) => x.url))
  process.exit(1)
}
console.log('✅ 사진·출처 메타데이터 연결 확인')
