import { describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import HomePage from './HomePage'

describe('HomePage AI 도우미', () => {
  it('groups the AI tools under one heading with a link to key settings', () => {
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    )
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
