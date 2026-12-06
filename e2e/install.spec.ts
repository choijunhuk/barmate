import { test, expect } from '@playwright/test'
import { passAgeGate } from './helpers'

// E2E 기기는 iPhone 13 — UA가 아이폰이라 기본은 "홈 화면에 추가" 안내 모드다

test('아이폰: 헤더 앱 설치 → 홈 화면에 추가 안내 → 확인하면 다시 와도 숨김', async ({ page }) => {
  await passAgeGate(page)
  await page.goto('/')
  await page.getByRole('button', { name: '앱 설치' }).click()

  const dialog = page.getByRole('dialog', { name: '홈 화면에 BarMate 추가' })
  await expect(dialog).toContainText('홈 화면에 추가')
  // 헤더의 backdrop-blur는 fixed 자식의 기준 상자가 된다 — 시트가 헤더에 갇혀 화면 밖으로 밀리면 안 된다
  await expect(dialog).toBeInViewport({ ratio: 1 })
  await dialog.getByRole('button', { name: '확인' }).click()

  await expect(dialog).toBeHidden()
  await expect(page.getByRole('button', { name: '앱 설치' })).toBeHidden()
  await page.reload()
  await expect(page.getByRole('heading').first()).toBeVisible()
  await expect(page.getByRole('button', { name: '앱 설치' })).toBeHidden()
})

test('브라우저가 설치를 제안하면 앱 설치는 안내 대신 설치 창을 띄운다', async ({ page }) => {
  await passAgeGate(page)
  await page.goto('/')
  await expect(page.getByRole('button', { name: '앱 설치' })).toBeVisible()

  // Chromium의 설치 제안을 흉내 — 앱이 시작 때 붙잡아 두어야 버튼이 이걸 쓴다
  await page.evaluate(() => {
    const e = new Event('beforeinstallprompt', { cancelable: true })
    Object.assign(e, {
      prompt: async () => {
        ;(window as unknown as { __prompted: boolean }).__prompted = true
      },
      userChoice: Promise.resolve({ outcome: 'accepted', platform: 'web' }),
    })
    window.dispatchEvent(e)
  })

  await page.getByRole('button', { name: '앱 설치' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(await page.evaluate(() => (window as unknown as { __prompted?: boolean }).__prompted)).toBe(true)
  await expect(page.getByRole('button', { name: '앱 설치' })).toBeHidden() // 수락 → 사라짐
})
