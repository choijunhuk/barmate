import { test, expect } from '@playwright/test'

test('CSP: 테마 스크립트는 동작, 허용 밖 fetch는 차단, 위반 로그 없음', async ({ page }) => {
  const violations: string[] = []
  page.on('console', (m) => {
    if (/Content Security Policy/i.test(m.text())) violations.push(m.text())
  })
  await page.goto('/')
  const yes = page.getByRole('button', { name: '네, 성인이에요' })
  if (await yes.isVisible().catch(() => false)) await yes.click()
  expect(await page.locator('meta[http-equiv="Content-Security-Policy"]').count()).toBe(1)
  expect(await page.evaluate(() => document.documentElement.getAttribute('data-theme'))).toMatch(/light|dark/)
  // 허용 목록 밖 호스트는 차단돼야 한다 (이 위반은 의도된 것 — 아래에서 example.com 메시지는 제외)
  const result = await page.evaluate(() => fetch('https://example.com').then(() => 'ok', () => 'blocked'))
  expect(result).toBe('blocked')
  await page.goto('/cocktails')
  await expect(page.locator('main')).toBeVisible()
  expect(violations.filter((v) => !v.includes('example.com'))).toEqual([])
})
