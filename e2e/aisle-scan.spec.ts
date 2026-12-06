import { test, expect } from '@playwright/test'
import { passAgeGate } from './helpers'

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
)

// 조니워커 레드에 ★5를 준 기록 — 메모는 AI 요청에 절대 들어가면 안 된다
const CELLAR_ENTRY = {
  id: 'e2e-aisle-1',
  user_id: 'local-user',
  wine_id: null,
  spirit_id: 'johnnie-walker-red',
  custom_wine_name: null,
  rating: 5,
  one_liner: 'E2E 비밀 메모',
  photo_url: null,
  drank_at: '2026-11-01',
  opened_at: null,
  tags: [],
}

test('키 없음: 홈의 매대 스캔 → AI 키 등록하기', async ({ page }) => {
  await passAgeGate(page)
  await page.goto('/')
  await page.getByRole('link', { name: /매대 스캔/ }).click()
  await expect(page).toHaveURL(/\/aisle-scan$/)
  await expect(page.getByRole('link', { name: 'AI 키 등록하기' })).toBeVisible()
})

test('코스트코 진열대 사진 → 다른 채널 대비 % → 살 만한 술 → 상세 (사진만 AI로 전송)', async ({ page }) => {
  let body: string | null = null
  await page.route('https://generativelanguage.googleapis.com/**', async (route) => {
    body = route.request().postData()
    const items = [
      { name: 'Johnnie Walker Red Label', name_ko: null, kind: 'spirit', price_krw: 36900, volume_ml: 1000 },
      { name: 'Cass Fresh', name_ko: '카스 프레시', kind: 'beer', price_krw: 2500, volume_ml: 500 },
    ]
    await route.fulfill({ json: { candidates: [{ content: { parts: [{ text: JSON.stringify({ items }) }] } }] } })
  })
  await passAgeGate(page)
  await page.evaluate((entry) => {
    localStorage.setItem('winemate.aiKey', JSON.stringify({ provider: 'gemini', apiKey: 'AIza-e2e-key-0000' }))
    localStorage.setItem('winemate.cellar', JSON.stringify([entry]))
  }, CELLAR_ENTRY)

  await page.goto('/aisle-scan')
  await page.getByRole('button', { name: '코스트코', exact: true }).click()
  await page.getByLabel('진열대 사진 선택').setInputFiles({ name: 'shelf.png', mimeType: 'image/png', buffer: PNG_1X1 })

  const picks = page.getByRole('region', { name: '살 만한 술' })
  await expect(picks.getByText('조니워커 레드 레이블')).toBeVisible()
  await expect(picks.getByText(/롯데마트보다 5% 싸요/)).toBeVisible()
  await expect(picks.getByText(/전에 ★5 줬어요/)).toBeVisible()
  await expect(page.getByText('매대 전체 (2)')).toBeVisible()
  await expect(page.getByText('찍은 가격 1개를 이 기기에 기억해 다음 비교에 써요')).toBeVisible()

  // 가로챈 요청이 실제로 나갔고, 셀러 기록·매장 선택은 들어 있지 않다
  expect(body).not.toBeNull()
  expect(body).not.toContain('E2E 비밀 메모')
  expect(body).not.toContain('johnnie-walker-red')
  expect(body).not.toContain('코스트코')
  expect(body).not.toContain('costco')

  await picks.getByRole('link', { name: '상세 보기' }).click()
  await expect(page).toHaveURL(/\/spirit\/johnnie-walker-red$/)
})
