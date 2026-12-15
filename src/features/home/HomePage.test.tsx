import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import HomePage from './HomePage'
import { useWineStore } from '../../stores/useWineStore'
import type { Wine } from '../../types'

const saved = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (key: string) => saved.get(key) ?? null,
  setItem: (key: string, value: string) => saved.set(key, value),
  removeItem: (key: string) => saved.delete(key),
})

afterEach(() => {
  cleanup()
  saved.clear()
  useWineStore.setState({ wines: [], loaded: false })
})

it('remembers selected search results and clears the local history', async () => {
  useWineStore.setState({ wines: [{ id: 'recent-wine', name_ko: '최근 와인', name_en: 'Recent Wine' } as Wine], loaded: true })
  const user = userEvent.setup()
  render(<MemoryRouter><HomePage /></MemoryRouter>)
  await user.type(screen.getByRole('combobox', { name: '와인·위스키·칵테일 통합 검색' }), '최근 와인')
  await user.click(screen.getByRole('option', { name: /최근 와인/ }))
  expect(localStorage.getItem('barmate-recent-beverages')).toContain('wine:recent-wine')
  await user.click(screen.getByRole('button', { name: '검색어 지우기' }))
  expect(within(screen.getByRole('region', { name: '최근 본 술' })).getByRole('link', { name: '최근 와인' })).toHaveAttribute('href', '/wine/recent-wine')
  await user.click(screen.getByRole('button', { name: '기록 지우기' }))
  expect(screen.queryByRole('region', { name: '최근 본 술' })).not.toBeInTheDocument()
  expect(localStorage.getItem('barmate-recent-beverages')).toBeNull()
})

describe('HomePage AI 도우미', () => {
  it('groups the AI tools under one heading with a link to key settings', () => {
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    )
    expect(screen.getByRole('link', { name: /셀러 다이어리/ })).toHaveAttribute('href', '/cellar')
    expect(screen.getByRole('link', { name: /내 통계/ })).toHaveAttribute('href', '/cellar/stats')
    const section = screen.getByRole('heading', { name: 'AI 도우미' }).closest('section')
    expect(section).not.toBeNull()
    const panel = within(section as HTMLElement)
    expect(panel.getByRole('link', { name: '내 AI 키 설정' })).toHaveAttribute('href', '/settings/ai')
    const tools: [RegExp, string, string][] = [
      [/라벨 스캔/, '/scan', '병 라벨을 찍으면 어떤 술인지 찾아드려요'],
      [/AI 소믈리에/, '/chat', '취향·안주·예산을 물어보세요'],
      [/메뉴판 스캔/, '/menu-scan', '바에서 뭐 시킬지 골라드려요'],
      [/매대 스캔/, '/aisle-scan', '마트 진열대를 찍으면 살 만한 술을 골라드려요'],
    ]
    for (const [name, href, hint] of tools) {
      const link = panel.getByRole('link', { name })
      expect(link).toHaveAttribute('href', href)
      expect(link).toHaveTextContent(hint)
    }
  })
})
