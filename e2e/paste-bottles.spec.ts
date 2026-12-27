import { test, expect } from '@playwright/test'
import { passAgeGate } from './helpers'

const stored = () => (JSON.parse(localStorage.getItem('winemate.bar') ?? '[]') as { ingredient_id: string; label: string }[])
  .map((b) => `${b.ingredient_id}:${b.label}`).sort()

test('술 목록을 붙여넣으면 아는 이름은 맞추고 모르는 것만 골라 한 번에 등록한다', async ({ page }) => {
  await passAgeGate(page)
  await page.goto('/bar')
  await page.getByText('목록 붙여넣어 한 번에 등록').click()
  const box = page.getByLabel(/한 줄에 한 병씩/)
  await box.fill('미도리\n조옥화 안동소주\n콜라\n와인\n모르는술\n론디이즈151')
  await page.getByRole('button', { name: '목록 읽기' }).click()
  await expect(page.getByText('6개를 읽었어요 · 2개는 종류를 골라 주세요')).toBeVisible()
  await expect(page.getByText('오타 고침 · 적은 이름 론디이즈151')).toBeVisible()
  const wine = page.getByRole('button', { name: /^와인 종류/ })
  await wine.click()
  await page.getByRole('searchbox', { name: '와인 종류 검색' }).fill('레드')
  await page.getByRole('button', { name: /^레드 와인/ }).first().click()
  await expect(wine).toContainText('레드 와인')
  await page.getByRole('button', { name: '5개 등록' }).click()
  await expect(page.getByRole('status')).toHaveText('5개를 등록했어요.')
  expect(await page.evaluate(stored)).toEqual(['ba-overproof-rum:론디아즈 151', 'ba-red-wine:', 'cola:', 'melon-liqueur:미도리', 'soju-distilled:조옥화 안동소주'])

  // 같은 목록을 다시 붙여넣어도 두 번 등록하지 않는다
  await box.fill('미도리\n콜라')
  await page.getByRole('button', { name: '목록 읽기' }).click()
  await expect(page.getByRole('button', { name: '0개 등록' })).toBeDisabled()
})

test('검색에 없는 술은 이름을 그대로 두고 종류만 골라 등록한다', async ({ page }) => {
  await passAgeGate(page)
  await page.goto('/bar')
  await page.getByPlaceholder(/보유 재료 추가/).fill('할머니 담금주')
  await page.getByText('‘할머니 담금주’ 직접 추가').click()
  await page.getByRole('button', { name: /^종류/ }).click()
  await page.getByRole('button', { name: /^기타 술/ }).click()
  await page.getByRole('button', { name: '이 이름으로 등록' }).click()
  await expect(page.getByText('보유 병 1개')).toBeVisible()
  await page.reload()
  await expect(page.getByText('할머니 담금주')).toBeVisible()
  expect(await page.evaluate(stored)).toEqual(['spirit-other:할머니 담금주'])
})
