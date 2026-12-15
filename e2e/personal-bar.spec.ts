import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { passAgeGate } from './helpers'

test('개인 사진과 기록을 백업하고 새 브라우저에 합쳐도 키와 기존 별점은 보호한다', async ({ page, browser, baseURL }) => {
  await passAgeGate(page)
  await page.goto('/spirit/ballantines-17')
  await page.getByLabel('내 사진 넣기').setInputFiles('public/images/catalog/cocktail-mojito.jpg')
  await expect(page.getByLabel('내 사진 교체')).toBeVisible()
  await page.evaluate(() => {
    localStorage.setItem('winemate.aiKey', JSON.stringify({ provider: 'gemini', apiKey: 'private-fixture-token' }))
    localStorage.setItem('barmate.ratings.v1', JSON.stringify({ 'wine:a': 2, 'wine:b': 5 }))
    localStorage.setItem('winemate.cellar', JSON.stringify([{
      id: 'abc', user_id: 'local-user', custom_wine_name: '테스트 음료', wine_id: null,
      rating: 5, drank_at: '2026-12-15', opened_at: null, photo_url: null, tags: ['달콤'], one_liner: '향긋해요',
    }]))
  })
  await page.goto('/bar/backup')
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: '백업 파일 저장' }).click()
  const file = await (await downloading).path()
  expect(await readFile(file, 'utf8')).not.toContain('private-fixture-token')
  const dest = await browser.newPage({ baseURL })
  try {
    await passAgeGate(dest)
    await dest.evaluate(() => localStorage.setItem('barmate.ratings.v1', JSON.stringify({ 'wine:a': 4 })))
    await dest.goto('/bar/backup')
    await dest.locator('input[type=file]').setInputFiles(file)
    await expect(dest.getByText(/개인 사진 1장/)).toBeVisible()
    await Promise.all([dest.waitForEvent('load'), dest.getByRole('button', { name: '합쳐서 복원' }).click()])
    expect(await dest.evaluate(() => JSON.parse(localStorage.getItem('barmate.ratings.v1')!))).toEqual({ 'wine:a': 4, 'wine:b': 5 })
    await dest.goto('/cellar')
    await expect(dest.getByText('향긋해요')).toBeVisible()
    await dest.goto('/spirit/ballantines-17')
    await expect(dest.locator('img[src^="blob:"]')).toBeVisible()
  } finally { await dest.close() }
})

test('구매 시뮬레이션은 실제 재고에 쓰지 않는다', async ({ page }) => {
  await passAgeGate(page)
  await page.goto('/bar')
  const panel = page.getByRole('region', { name: '홈바 확장 추천' })
  await panel.locator('summary').first().click()
  await panel.getByRole('button', { name: '이 조합으로 시뮬레이션' }).first().click()
  await expect(panel.getByText(/새로 만들 수 있는 칵테일 \+2종/)).toBeVisible()
  await panel.getByRole('button', { name: '초기화' }).click()
  await expect(panel.getByText(/새로 만들 수 있는 칵테일/)).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('winemate.bar'))).toBeNull()
})

test('앱을 닫고 새 탭에서 리뷰를 이어 쓴 후 저장하면 초안을 지운다', async ({ page, context }) => {
  await passAgeGate(page)
  await page.goto('/cellar')
  await page.getByRole('button', { name: /오늘 마신 술 기록/ }).click()
  await page.getByPlaceholder(/목록에 없으면/).fill('기록 테스트')
  await page.getByPlaceholder(/한줄평/).fill('나중에 이어 쓰기')
  await page.getByRole('button', { name: '5점', exact: true }).click()
  await page.getByPlaceholder(/태그/).fill('달콤')
  await page.close()
  const next = await context.newPage()
  await next.goto('/cellar')
  await next.getByRole('button', { name: '작성 중인 기록 이어 쓰기' }).click()
  await expect(next.getByPlaceholder(/한줄평/)).toHaveValue('나중에 이어 쓰기')
  await next.getByRole('button', { name: '기록하기', exact: true }).click()
  await expect(next.getByText('나중에 이어 쓰기')).toBeVisible()
  await next.reload()
  await expect(next.getByText('나중에 이어 쓰기')).toBeVisible()
  await expect(next.getByText('작성 중인 기록 이어 쓰기')).toHaveCount(0)
  expect(await next.evaluate(() => JSON.parse(localStorage.getItem('winemate.cellar')!)[0].rating)).toBe(5)
})

test('복원 중 저장 용량 오류가 나면 먼저 쓴 기록도 되돌린다', async ({ page }) => {
  await passAgeGate(page)
  await page.goto('/bar/backup')
  await page.evaluate(() => {
    localStorage.setItem('winemate.cellar', '[]')
    const write = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (key === 'barmate.ratings.v1') throw new DOMException('Full', 'QuotaExceededError')
      write.call(this, key, value)
    }
  })
  const backup = { format: 'barmate-v1', profile: null, photos: {}, ratings: { 'wine:a': 4 },
    prices: [], alerts: [], restock: [], bar: [], cellar: [{
      id: 'abc', user_id: 'local-user', custom_wine_name: '원본', rating: 4, tags: [], drank_at: '2026-12-01', one_liner: '테스트',
    }] }
  await page.locator('input[type=file]').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) })
  await page.getByRole('button', { name: '합쳐서 복원' }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('winemate.cellar'))).toBe('[]')
})

test('다이어리에서 높게 평가한 제품을 홈 추천 근거로 사용한다', async ({ page }) => {
  await passAgeGate(page)
  await page.evaluate(() => localStorage.setItem('winemate.cellar', JSON.stringify([{
    id: 'abc', user_id: 'local-user', spirit_id: 'johnnie-walker-black', wine_id: null, tags: ['스모키'],
    rating: 5, drank_at: '2026-12-01', photo_url: null, opened_at: null, one_liner: '향이 좋음',
  }])))
  await page.reload()
  const picks = page.getByRole('region', { name: '내 취향 기반 추천' })
  await expect(picks.getByRole('link').first()).toContainText('마신 기록')
  await expect(picks.locator('a[href="/spirit/johnnie-walker-black"]')).toHaveCount(0)
})
