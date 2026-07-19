// 오픈 라이선스 이미지 자동 수집 (P2 tier-1). pg_cron 또는 어드민 수동 트리거.
// ⚠️ 합법성: Wikimedia Commons API의 CC 라이선스 이미지만 수집하며, 라이선스·저작자·출처를
//    반드시 함께 저장한다. 쇼핑몰 상품 사진 등 저작권 이미지는 절대 수집하지 않는다.
//    상세 근거는 저장소 루트 SOURCES.md 참고.
// 배포: supabase functions deploy image-sync
import { createClient } from 'npm:@supabase/supabase-js@2'

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
)

// 재사용 허용 CC 라이선스만 통과 (NonCommercial/NoDerivatives 등은 제외)
// 주의: 접두 정규식만으론 "CC BY-NC 4.0"이 "cc by" 접두에 걸려 통과함 → NC/ND 명시 차단 병행
const ALLOWED_LICENSE = /^(cc0|cc[- ]by([- ]sa)?|public domain)/i
const FORBIDDEN_LICENSE = /\b(nc|nd)\b|noncommercial|non-commercial|noderiv/i

function isAllowedLicense(license: string): boolean {
  return ALLOWED_LICENSE.test(license) && !FORBIDDEN_LICENSE.test(license)
}

interface CommonsImage {
  url: string
  thumb: string
  license: string
  licenseUrl: string
  author: string
  pageUrl: string
}

// Wikimedia Commons: 파일 검색 → 라이선스 메타 조회
async function searchCommons(query: string): Promise<CommonsImage | null> {
  const searchUrl =
    'https://commons.wikimedia.org/w/api.php?' +
    new URLSearchParams({
      action: 'query',
      generator: 'search',
      gsrsearch: `${query} bottle`,
      gsrnamespace: '6', // File
      gsrlimit: '5',
      prop: 'imageinfo',
      iiprop: 'url|extmetadata',
      iiurlwidth: '400',
      format: 'json',
      origin: '*',
    })
  const res = await fetch(searchUrl, { headers: { 'User-Agent': 'BarMate/1.0 (image-sync)' } })
  if (!res.ok) throw new Error(`Commons API ${res.status}`)
  const json = await res.json()
  const pages = json.query?.pages
  if (!pages) return null

  for (const page of Object.values(pages) as Record<string, unknown>[]) {
    const info = (page.imageinfo as Record<string, unknown>[] | undefined)?.[0]
    if (!info) continue
    const meta = info.extmetadata as Record<string, { value: string }> | undefined
    const license = meta?.LicenseShortName?.value ?? meta?.License?.value ?? ''
    if (!isAllowedLicense(license)) continue // 허용 라이선스만
    return {
      url: info.url as string,
      thumb: (info.thumburl as string) ?? (info.url as string),
      license,
      licenseUrl: meta?.LicenseUrl?.value ?? '',
      author: (meta?.Artist?.value ?? '').replace(/<[^>]+>/g, '').trim() || 'Unknown',
      pageUrl: (info.descriptionurl as string) ?? '',
    }
  }
  return null
}

// Wikidata P18 폴백 — Commons 직접 검색 실패 시 엔티티 검색 → P18(이미지) 파일명 →
// Commons 파일 메타로 라이선스 검증(동일 ALLOWED_LICENSE 게이트). Wikidata 자체는 CC0.
async function searchWikidataP18(query: string): Promise<CommonsImage | null> {
  const entityUrl =
    'https://www.wikidata.org/w/api.php?' +
    new URLSearchParams({
      action: 'wbsearchentities',
      search: query,
      language: 'en',
      type: 'item',
      limit: '3',
      format: 'json',
      origin: '*',
    })
  const res = await fetch(entityUrl, { headers: { 'User-Agent': 'BarMate/1.0 (image-sync)' } })
  if (!res.ok) return null
  const json = await res.json()
  const ids: string[] = (json.search ?? []).map((s: { id: string }) => s.id)

  for (const id of ids) {
    const claimRes = await fetch(
      `https://www.wikidata.org/w/api.php?` +
        new URLSearchParams({
          action: 'wbgetclaims',
          entity: id,
          property: 'P18',
          format: 'json',
          origin: '*',
        }),
      { headers: { 'User-Agent': 'BarMate/1.0 (image-sync)' } },
    )
    if (!claimRes.ok) continue
    const claims = await claimRes.json()
    const file = claims.claims?.P18?.[0]?.mainsnak?.datavalue?.value as string | undefined
    if (!file) continue
    // Commons 파일 메타에서 라이선스 확인 — 허용 라이선스만 통과 (Commons 경로와 동일 기준)
    const infoUrl =
      'https://commons.wikimedia.org/w/api.php?' +
      new URLSearchParams({
        action: 'query',
        titles: `File:${file}`,
        prop: 'imageinfo',
        iiprop: 'url|extmetadata',
        iiurlwidth: '400',
        format: 'json',
        origin: '*',
      })
    const infoRes = await fetch(infoUrl, { headers: { 'User-Agent': 'BarMate/1.0 (image-sync)' } })
    if (!infoRes.ok) continue
    const infoJson = await infoRes.json()
    const pages = infoJson.query?.pages
    if (!pages) continue
    for (const page of Object.values(pages) as Record<string, unknown>[]) {
      const info = (page.imageinfo as Record<string, unknown>[] | undefined)?.[0]
      if (!info) continue
      const meta = info.extmetadata as Record<string, { value: string }> | undefined
      const license = meta?.LicenseShortName?.value ?? meta?.License?.value ?? ''
      if (!isAllowedLicense(license)) continue
      return {
        url: info.url as string,
        thumb: (info.thumburl as string) ?? (info.url as string),
        license,
        licenseUrl: meta?.LicenseUrl?.value ?? '',
        author: (meta?.Artist?.value ?? '').replace(/<[^>]+>/g, '').trim() || 'Unknown',
        pageUrl: (info.descriptionurl as string) ?? '',
      }
    }
  }
  return null
}

// 호출자 검증: cron 서비스 토큰(CRON_SECRET) 또는 admin_users 멤버만 허용
async function isAuthorized(req: Request): Promise<boolean> {
  const cronSecret = Deno.env.get('CRON_SECRET')
  if (cronSecret && req.headers.get('x-cron-secret') === cronSecret) return true
  const auth = req.headers.get('Authorization')
  if (!auth) return false
  const anon = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: auth } } },
  )
  const { data: user } = await anon.auth.getUser()
  if (!user.user) return false
  const { data: admin } = await supabase
    .from('admin_users')
    .select('user_id')
    .eq('user_id', user.user.id)
    .maybeSingle()
  return Boolean(admin)
}

Deno.serve(async (req) => {
  // 어드민(admin_users) 또는 cron 전용 — 쓰기 전 명시적 인가 확인
  if (!(await isAuthorized(req))) {
    return Response.json({ error: 'forbidden' }, { status: 403 })
  }
  const parsed = Number(new URL(req.url).searchParams.get('limit'))
  const limit = Math.min(50, Math.max(1, Number.isFinite(parsed) && parsed > 0 ? parsed : 10))

  // 이미지 없는 와인/스피릿부터
  const { data: wines } = await supabase
    .from('wines')
    .select('id, name_en')
    .is('image_url', null)
    .limit(limit)

  const targets = [
    ...(wines ?? []).map((w) => ({ table: 'wine', id: w.id as string, q: w.name_en as string })),
  ]

  let collected = 0
  const skipped: string[] = []
  for (const t of targets) {
    // 이미 수집된 게 있으면 스킵
    const { data: existing } = await supabase
      .from('beverage_images')
      .select('id')
      .eq('wine_id', t.id)
      .limit(1)
    if (existing && existing.length > 0) continue

    try {
      // 1차 Commons 검색 → 실패 시 Wikidata P18로 파일 발견 (동일 라이선스 게이트).
      // 폴백이어도 실제 파일·라이선스는 Commons 것이므로 source enum은 'wikimedia' 유지.
      const img = (await searchCommons(t.q)) ?? (await searchWikidataP18(t.q))
      if (!img) {
        skipped.push(t.id)
        continue
      }
      await supabase.from('beverage_images').insert({
        wine_id: t.id,
        source: 'wikimedia',
        url: img.url,
        thumb_url: img.thumb,
        license: img.license,
        license_url: img.licenseUrl,
        author: img.author,
        source_page_url: img.pageUrl,
        status: 'active',
      })
      collected++
    } catch (e) {
      console.error(`image-sync ${t.id}:`, e)
      skipped.push(t.id)
    }
  }

  return Response.json({ targets: targets.length, collected, skipped: skipped.length })
})
