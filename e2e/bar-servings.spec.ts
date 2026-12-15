import { expect, test } from '@playwright/test'
import { passAgeGate } from './helpers'

test('measured inventory shows limiting servings and survives reload', async ({ page }) => {
  await passAgeGate(page)
  await page.goto('/bar')
  const search = page.getByPlaceholder(/보유 재료 추가/)
  await search.fill('보드카')
  await page.getByRole('button', { name: /보드카.*추가/ }).first().click()
  await search.fill('커피 리큐어')
  await page.getByRole('button', { name: /커피 리큐어.*추가/ }).first().click()
  await page.getByRole('spinbutton', { name: 'vodka-plain 남은 양 ml' }).fill('120')
  await page.getByRole('spinbutton', { name: 'vodka-plain 남은 양 ml' }).blur()
  await page.getByRole('spinbutton', { name: 'coffee-liqueur 남은 양 ml' }).fill('80')
  await page.getByRole('spinbutton', { name: 'coffee-liqueur 남은 양 ml' }).blur()
  await page.goto('/cocktail/black-russian')
  await expect(page.getByText('기록한 잔량으로 2잔 가능')).toBeVisible()
  await page.reload()
  await expect(page.getByText('기록한 잔량으로 2잔 가능')).toBeVisible()
})
