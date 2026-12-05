import { test, expect } from '@playwright/test'

// 첫 방문 SW claim 새로고침이 page.goto와 겹치는 플레이크 방지 (helpers.ts passAgeGate와 같은 이유)
test.use({ serviceWorkers: 'block' })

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
  // fetch 실패만으로는 CORS와 구분되지 않으므로, 정책이 직접 낸 securitypolicyviolation 이벤트를 확인한다.
  const violation = await page.evaluate(
    () =>
      new Promise<{ blockedURI: string; directive: string } | null>((resolve) => {
        const timer = setTimeout(() => resolve(null), 3000)
        document.addEventListener(
          'securitypolicyviolation',
          (e) => {
            clearTimeout(timer)
            resolve({ blockedURI: e.blockedURI, directive: e.effectiveDirective || e.violatedDirective })
          },
          { once: true },
        )
        fetch('https://example.com').catch(() => {})
      }),
  )
  expect(violation).not.toBeNull()
  expect(violation!.directive.startsWith('connect-src')).toBe(true)
  expect(violation!.blockedURI).toContain('example.com')
  await page.goto('/cocktails')
  await expect(page.locator('main')).toBeVisible()
  expect(violations.filter((v) => !v.includes('example.com'))).toEqual([])
})
