import { test, expect } from '@playwright/test'
import { passAgeGate } from './helpers'

test('여러 병 중 미등록 술을 고르면 이름과 사진이 리뷰 저장까지 이어진다', async ({ page }) => {
  const items = ['노을빛 포도밭', '달빛 정원'].map((name_ko) => ({ kind: 'wine', name_ko, confidence: 'high' }))
  await page.route('https://generativelanguage.googleapis.com/**', (route) =>
    route.fulfill({ json: { candidates: [{ content: { parts: [{ text: JSON.stringify({ items }) }] } }] } }))
  await passAgeGate(page)
  await page.evaluate(() => localStorage.setItem('winemate.aiKey', JSON.stringify({ provider: 'gemini', apiKey: 'AIza-e2e-test' })))
  await page.goto('/scan')
  await page.locator('input[type=file]').setInputFiles('public/images/catalog/cocktail-gin-tonic.jpg')
  await page.getByRole('link', { name: /리뷰 쓰기/ }).nth(1).click()
  await expect(page.getByPlaceholder('목록에 없으면 직접 입력')).toHaveValue('달빛 정원')
  await page.getByPlaceholder(/한줄평/).fill('산뜻한 향')
  await page.getByRole('button', { name: '기록하기', exact: true }).click()
  await expect(page.getByText('산뜻한 향')).toBeVisible()
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('winemate.cellar') ?? '[]'))
  expect(saved).toHaveLength(1)
  expect(saved[0].custom_wine_name).toBe('달빛 정원')
  expect(saved[0].photo_url).toMatch(/^data:image\/jpeg/)
})
