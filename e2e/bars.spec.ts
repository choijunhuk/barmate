import { test, expect, type Page } from '@playwright/test'
import { passAgeGate } from './helpers'

// preview 빌드에는 Kakao 키가 없다 — 키 없는 경로(안내 + 다녀온 바)를 검증한다.
const SEED_ENTRY = {
  id: 'e2e-bar-1',
  user_id: 'local-user',
  wine_id: null,
  custom_wine_name: '테스트 와인',
  rating: 5,
  one_liner: '',
  photo_url: null,
  drank_at: '2026-12-01',
  opened_at: null,
  tags: [],
  place: {
    kakao_id: '999',
    name: 'E2E 와인바',
    address: '서울 중구',
    lat: 37.5665,
    lng: 126.978,
    kind: 'wine',
    place_url: 'https://place.map.kakao.com/999',
  },
}

async function seedVisit(page: Page) {
  await page.evaluate((entry) => {
    localStorage.setItem('winemate.cellar', JSON.stringify([entry]))
  }, SEED_ENTRY)
}

test('키 없음: 안내와 다녀온 바', async ({ page }) => {
  await passAgeGate(page)
  await seedVisit(page)
  await page.goto('/bars')
  await expect(page.getByText('지도 키가 설정되면 주변 바를 찾을 수 있어요')).toBeVisible()
  await expect(page.getByText('E2E 와인바')).toBeVisible()
  await expect(page.getByText('🚗 음주 후엔 운전하지 마세요')).toBeVisible()
})

test('셀러 목록에 📍 바 이름', async ({ page }) => {
  await passAgeGate(page)
  await seedVisit(page)
  await page.goto('/cellar')
  const link = page.getByRole('link', { name: '📍 E2E 와인바' })
  await expect(link).toHaveAttribute('href', 'https://place.map.kakao.com/999')
})

test('/stores → /bars', async ({ page }) => {
  await passAgeGate(page)
  await page.goto('/stores')
  await page.getByRole('link', { name: /주변 바/ }).click()
  await expect(page).toHaveURL(/\/bars$/)
})

test('칵테일 상세 → 바에서 마시기', async ({ page }) => {
  await passAgeGate(page)
  await page.goto('/cocktails')
  await page.locator('a[href^="/cocktail/"]').first().click()
  await expect(page).toHaveURL(/\/cocktail\//)
  await page.getByRole('link', { name: /바에서 마시기/ }).click()
  await expect(page).toHaveURL(/\/bars\?kind=cocktail$/)
  await expect(page.getByRole('tab', { name: '칵테일바' })).toHaveAttribute('aria-selected', 'true')
})
