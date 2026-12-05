import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from './App'

const routes = [
  '/',
  '/recommend',
  '/pairing',
  '/stores',
  '/cellar',
  '/onboarding',
  // BarMate 확장 라우트 (회귀 게이트)
  '/bar',
  '/cocktails',
  '/spirits',
  '/cocktail/gin-tonic',
  '/spirit/suntory-kakubin',
  '/settings/ai',
]

describe('route shell', () => {
  it.each(routes)('renders %s without crash', (path) => {
    const { unmount } = render(
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>,
    )
    expect(screen.getAllByText('홈').length).toBeGreaterThan(0)
    unmount()
  })

  it('알 수 없는 URL은 404 안내 (빈 화면 금지)', async () => {
    render(
      <MemoryRouter initialEntries={['/no-such-page']}>
        <App />
      </MemoryRouter>,
    )
    expect(await screen.findByText('페이지를 찾을 수 없어요')).toBeInTheDocument()
  })
})
