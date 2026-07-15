import { test, expect, type Page } from '@playwright/test'

// 각 테스트는 깨끗한 컨텍스트 → 만 19세 게이트부터 통과
async function passAgeGate(page: Page) {
  await page.goto('/')
  const yes = page.getByRole('button', { name: '네, 성인이에요' })
  if (await yes.isVisible().catch(() => false)) await yes.click()
}

test('1. 만 19세 게이트 → 홈 진입', async ({ page }) => {
  await page.goto('/')
  // 첫 방문 게이트 노출
  await expect(page.getByRole('heading', { name: '만 19세 이상인가요?' })).toBeVisible()
  await page.getByRole('button', { name: '네, 성인이에요' }).click()
  // 홈 세리프 히어로 + 하단 탭
  await expect(page.getByRole('heading', { name: /뭐 마실까요/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /칵테일/ }).first()).toBeVisible()
})

test('2. 온보딩 6문항 → 취향 추천', async ({ page }) => {
  await passAgeGate(page)
  await page.goto('/onboarding')
  // 6문항 — 각 단계의 옵션 카드(grid 내 첫 버튼) 선택. 뒤로가기 화살표는 grid 밖이라 안 잡힘.
  for (let i = 0; i < 6; i++) {
    await page.locator('main .grid button').first().click()
    await page.waitForTimeout(200)
  }
  await expect(page).toHaveURL(/\/recommend/)
  await expect(page.getByText('취향 맞춤 추천')).toBeVisible()
})

test('3. 홈바 재료 2개 → 만들 수 있는 칵테일 → 상세', async ({ page }) => {
  await passAgeGate(page)
  await page.goto('/bar')
  const search = page.getByPlaceholder(/보유 재료 추가/)
  await search.fill('진')
  await page.getByRole('button', { name: /드라이 진/ }).first().click()
  await search.fill('토닉')
  await page.getByRole('button', { name: /토닉워터/ }).first().click()
  // 지금 만들 수 있는 칵테일 등장
  await expect(page.getByRole('heading', { name: /지금 만들 수 있는 칵테일/ })).toBeVisible()
  await page.getByRole('link', { name: /진토닉/ }).first().click()
  await expect(page).toHaveURL(/\/cocktail\//)
  await expect(page.getByRole('heading', { name: /만드는 법/ })).toBeVisible()
})

test('4. 스피릿 목록 → 상세(하이볼·살 때 지표)', async ({ page }) => {
  await passAgeGate(page)
  await page.goto('/spirits')
  await page.getByRole('link', { name: /산토리 가쿠빈/ }).click()
  await expect(page).toHaveURL(/\/spirit\//)
  await expect(page.getByRole('heading', { name: /이 병 어떻게 마실까/ })).toBeVisible()
  await expect(page.getByRole('heading', { name: /시세 & 살 때 지표/ })).toBeVisible()
})

test('5. 페어링 치킨 → specific 상단 + 다크모드 토글 지속', async ({ page }) => {
  await passAgeGate(page)
  await page.goto('/pairing?q=치킨')
  await expect(page.getByRole('heading', { name: /이 와인이 딱이에요/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /이 와인 근처 어디서/ }).first()).toBeVisible()
  // 다크모드 토글 → 재로드 후 유지
  await page.getByRole('button', { name: /다크 모드로/ }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})
