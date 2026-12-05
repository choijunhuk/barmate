import { test, expect } from '@playwright/test'
import { passAgeGate } from './helpers'

test('키 없음 → 챗에서 설정으로 이동', async ({ page }) => {
  await passAgeGate(page)
  await page.goto('/chat')
  await page.getByRole('link', { name: 'AI 키 등록하기' }).click()
  await expect(page).toHaveURL(/\/settings\/ai/)
})

test('Gemini 키 등록 → 챗 추천, DB 밖 추천은 숨김, 키는 헤더로만', async ({ page }) => {
  const requests: { url: string; key: string | undefined }[] = []
  let reply = '{"ok":true}'
  await page.route('https://generativelanguage.googleapis.com/**', async (route) => {
    requests.push({ url: route.request().url(), key: route.request().headers()['x-goog-api-key'] })
    await route.fulfill({ json: { candidates: [{ content: { parts: [{ text: reply }] } }] } })
  })
  await passAgeGate(page)
  await page.goto('/settings/ai')
  await page.getByLabel('API 키').fill('AIza-e2e-key-0000')
  await page.getByRole('button', { name: '연결 테스트' }).click()
  await expect(page.getByText('✅ 연결됨')).toBeVisible()
  await page.getByRole('button', { name: '저장' }).click()

  reply = JSON.stringify({
    reply: '이 와인 어때요?',
    recommendations: [
      { wine_id: 'frontera-cabernet-sauvignon', reason: '가성비 좋아요' },
      { wine_id: 'not-in-db', reason: '가짜' },
    ],
  })
  await page.goto('/chat')
  await page.getByPlaceholder('상황을 말해주세요 (음식·기분·예산)').fill('3만원 이하 레드 추천')
  await page.getByRole('button', { name: '보내기' }).click()
  await expect(page.getByText('이 와인 어때요?')).toBeVisible()
  await expect(page.getByText('콘차이토로 프론테라 카베르네 소비뇽')).toBeVisible()
  await expect(page.getByText('가짜')).toHaveCount(0)
  expect(requests.length).toBeGreaterThan(0)
  expect(requests.every((r) => r.key === 'AIza-e2e-key-0000' && !r.url.includes('AIza-e2e-key-0000'))).toBe(true)
})
