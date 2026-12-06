import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import CocktailDetailPage from './CocktailDetailPage'

describe('CocktailDetailPage ingredients', () => {
  it('tells screen readers which ingredients are missing, without emoji markers', async () => {
    // 로컬 모드 + 빈 홈바: 상비 재료가 아닌 재료는 모두 "없는 재료"
    render(
      <MemoryRouter initialEntries={['/cocktails/negroni']}>
        <Routes>
          <Route path="/cocktails/:id" element={<CocktailDetailPage />} />
        </Routes>
      </MemoryRouter>,
    )
    const missing = await screen.findAllByText('없는 재료:', { exact: false })
    expect(missing.length).toBeGreaterThan(0)
    expect(document.body.textContent).not.toMatch(/⬜/)
  })
})
