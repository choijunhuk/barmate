import { test, expect } from '@playwright/test'
import { passAgeGate } from './helpers'

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
)

const CELLAR_ENTRY = {
  id: 'e2e-menu-1',
  user_id: 'local-user',
  wine_id: null,
  custom_wine_name: '얼그레이 하이볼',
  rating: 5,
  one_liner: '',
  photo_url: null,
  drank_at: '2026-12-01',
  opened_at: null,
  tags: [],
}

test('키 없음: 홈의 메뉴판 스캔 → AI 키 등록하기', async ({ page }) => {
  await passAgeGate(page)
  await page.goto('/')
  await page.getByRole('link', { name: /메뉴판 스캔/ }).click()
  await expect(page).toHaveURL(/\/menu-scan$/)
  await expect(page.getByRole('link', { name: 'AI 키 등록하기' })).toBeVisible()
})

test('메뉴판 사진 → 내 기록 기반 추천 → 이걸로 기록 (사진만 AI로 전송)', async ({ page }) => {
  let body: string | null = null
  await page.route('https://generativelanguage.googleapis.com/**', async (route) => {
    body = route.request().postData()
    const items = [
      { name: '얼그레이 하이볼', name_ko: '얼그레이 하이볼', kind: 'cocktail', base: 'whisky', sweetness: 3, strength: 'light', price_krw: 15000, desc: null },
      { name: 'Negroni', name_ko: null, kind: 'cocktail', base: 'gin', sweetness: 2, strength: 'strong', price_krw: 18000, desc: null },
      { name: 'Chardonnay', name_ko: null, kind: 'wine', base: null, sweetness: 1, strength: 'medium', price_krw: 12000, desc: null },
    ]
    await route.fulfill({ json: { candidates: [{ content: { parts: [{ text: JSON.stringify({ items }) }] } }] } })
  })
  await passAgeGate(page)
  await page.evaluate((entry) => {
    localStorage.setItem('winemate.aiKey', JSON.stringify({ provider: 'gemini', apiKey: 'AIza-e2e-key-0000' }))
    localStorage.setItem('winemate.cellar', JSON.stringify([entry]))
  }, CELLAR_ENTRY)

  await page.goto('/menu-scan')
  await page.getByLabel('메뉴판 사진 선택').setInputFiles({ name: 'menu.png', mimeType: 'image/png', buffer: PNG_1X1 })

  await expect(page.getByText('💡 전에 ★5 줬어요').first()).toBeVisible()
  await expect(page.getByText('메뉴 전체 (3)')).toBeVisible()

  // 가로챈 요청이 실제로 나갔고, 셀러 기록(얼그레이)은 들어 있지 않다
  expect(body).not.toBeNull()
  expect(body).not.toContain('얼그레이')

  await page.getByRole('button', { name: '이걸로 기록' }).first().click()
  await expect(page).toHaveURL(/\/cellar/)
  await expect(page.getByPlaceholder('목록에 없으면 직접 입력')).toHaveValue('얼그레이 하이볼')
})
