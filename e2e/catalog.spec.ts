import { test, expect } from '@playwright/test'
import { passAgeGate } from './helpers'

test('사진으로 둘러보기에서 사진과 상세 페이지를 연결한다', async ({ page }) => {
  await passAgeGate(page)
  await page.getByRole('link', { name: /사진으로 둘러보기/ }).click()
  await page.getByRole('button', { name: '칵테일', exact: true }).click()
  const card = page.getByRole('link', { name: '진토닉', exact: true })
  await expect(card.locator('img')).toHaveJSProperty('complete', true)
  await card.click()
  await expect(page).toHaveURL(/\/cocktail\/gin-tonic$/)
})

test('세부 주종과 무알코올을 따로 탐색한다', async ({ page }) => {
  await passAgeGate(page)
  await page.goto('/spirits')
  await page.getByRole('button', { name: '맥주', exact: true }).click()
  await expect(page.getByRole('heading', { name: /기네스 드래프트/ })).toBeVisible()
  await page.goto('/cocktails')
  await page.getByRole('button', { name: '무알코올' }).click()
  await expect(page.getByText('버진 모히토', { exact: true })).toBeVisible()
  await expect(page.getByText('진토닉', { exact: true })).toHaveCount(0)
})

test('외부 라벨은 선택한 뒤에만 요청하고 실패하면 안내한다', async ({ page }) => {
  const requests: string[] = []
  await page.route('https://**/*', async (route) => {
    if (route.request().resourceType() !== 'image') return route.continue()
    requests.push(route.request().url())
    await route.abort()
  })
  await passAgeGate(page)
  await page.goto('/search')
  await expect(page.getByRole('heading', { name: /사진으로 둘러보기/ })).toBeVisible()
  expect(requests).toHaveLength(0)
  await page.getByRole('checkbox', { name: /외부 사진만 보기/ }).check()
  await expect(page.getByText('사진을 불러오지 못했어요').first()).toBeVisible()
  expect(requests.length).toBeGreaterThan(0)
})

test('외부 칵테일 사진과 출처를 목록과 상세에서 확인한다', async ({ page }) => {
  await page.route('https://raw.githubusercontent.com/**', (route) =>
    route.fulfill({ path: 'public/images/catalog/cocktail-gin-tonic.jpg', contentType: 'image/jpeg' }))
  await passAgeGate(page)
  await page.goto('/search?type=cocktail')
  await page.getByRole('checkbox', { name: /외부 사진만 보기/ }).check()
  const card = page.locator('a[href="/cocktail/whisky-highball"]')
  await expect(card).toContainText('Cocktail Club')
  await card.click()
  await expect(page.getByText(/Cocktail Club/)).toBeVisible()
  await page.getByRole('button', { name: '외부 사진 보기' }).click()
  await expect(page.getByRole('link', { name: /원본 사진 열기/ })).toHaveAttribute('href', /whisky-highball\.webp$/)
})

test('개인 사진을 추가하고 새로고침 후 교체하고 복원한다', async ({ page }) => {
  await passAgeGate(page)
  await page.goto('/spirit/ballantines-17')
  await expect(page.getByText(/임시 일러스트/)).toBeVisible()
  await page.getByLabel('내 사진 넣기').setInputFiles('public/images/catalog/cocktail-gin-tonic.jpg')
  await expect(page.getByLabel('내 사진 교체')).toBeVisible()
  await page.reload()
  const photo = page.locator('img[src^="blob:"]')
  await expect(photo).toBeVisible()
  const first = await photo.getAttribute('src')
  await page.getByLabel('내 사진 교체').setInputFiles('public/images/catalog/cocktail-mojito.jpg')
  await expect(photo).not.toHaveAttribute('src', first!)
  await page.getByRole('button', { name: '기본 이미지로 복원' }).click()
  await expect(page.getByText(/임시 일러스트/)).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('내 사진 넣기')).toBeVisible()
  await expect(photo).toHaveCount(0)
})
