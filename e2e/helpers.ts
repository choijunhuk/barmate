import type { Page } from '@playwright/test'

// 각 테스트는 깨끗한 컨텍스트 → 만 19세 게이트부터 통과
export async function passAgeGate(page: Page) {
  // E2E는 매 테스트가 깨끗한 상태여야 해서 SW 등록을 끈다(PWA 동작은 검증 대상이 아님).
  // 첫 방문 새로고침은 src/lib/pwa.ts에서 없앴지만, SW 캐시가 시드·응답 가로채기와 섞일 여지도 없앤다.
  await page.addInitScript(() => {
    delete (Navigator.prototype as unknown as Record<string, unknown>).serviceWorker
  })
  await page.goto('/')
  const yes = page.getByRole('button', { name: '네, 성인이에요' })
  if (await yes.isVisible().catch(() => false)) await yes.click()
}
