import type { Page } from '@playwright/test'

// 각 테스트는 깨끗한 컨텍스트 → 만 19세 게이트부터 통과
export async function passAgeGate(page: Page) {
  // 첫 방문에서 SW가 활성화·claim되면 앱이 스스로 새로고침한다(src/lib/pwa.ts).
  // 이 새로고침이 곧바로 이어지는 page.goto와 겹치면 ERR_ABORTED로 플레이크가 나므로,
  // 이 E2E에서는 SW 등록을 비활성화한다(PWA 동작은 검증 대상이 아님).
  await page.addInitScript(() => {
    delete (Navigator.prototype as unknown as Record<string, unknown>).serviceWorker
  })
  await page.goto('/')
  const yes = page.getByRole('button', { name: '네, 성인이에요' })
  if (await yes.isVisible().catch(() => false)) await yes.click()
}
