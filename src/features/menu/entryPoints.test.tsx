import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import HomePage from '../home/HomePage'
import ScanPage from '../scan/ScanPage'
import { aiAvailable } from '../../lib/ai'

vi.mock('../../lib/ai', async () => {
  const actual = await vi.importActual<typeof import('../../lib/ai')>('../../lib/ai')
  return { ...actual, aiAvailable: vi.fn() }
})
const available = vi.mocked(aiAvailable)

const LINK_NAME = '바에 있나요? 메뉴판을 찍어 한 잔 고르기 →'
const AISLE_LINK_NAME = '마트에 있나요? 진열대를 찍어 가격 비교하기 →'

beforeEach(() => {
  available.mockReset()
})

describe('menu scan entry points', () => {
  it('home has a 메뉴판 스캔 card linking to /menu-scan, emoji hidden from its name', () => {
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    )
    const link = screen.getByRole('link', { name: /메뉴판 스캔/ })
    expect(link).toHaveAttribute('href', '/menu-scan')
    expect(link).toHaveTextContent('바에서 뭐 시킬지 골라드려요')
    expect(link.querySelector('[aria-hidden="true"]')?.textContent).toBe('🧾')
    // 접근성 이름에는 이모지가 없다
    expect(screen.getByRole('link', { name: /메뉴판 스캔/ }).getAttribute('aria-label')).toBeNull()
    expect(screen.queryByRole('link', { name: /🧾/ })).toBeNull()
  })

  it.each([
    ['키 있음', true],
    ['키 없음', false],
  ])('/scan (%s) links to /menu-scan', (_label, hasKey) => {
    available.mockReturnValue(hasKey)
    render(
      <MemoryRouter>
        <ScanPage />
      </MemoryRouter>,
    )
    expect(screen.getByRole('link', { name: LINK_NAME })).toHaveAttribute('href', '/menu-scan')
    expect(screen.getByRole('link', { name: AISLE_LINK_NAME })).toHaveAttribute('href', '/aisle-scan')
  })

  it('home has a 매대 스캔 card linking to /aisle-scan', () => {
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    )
    const link = screen.getByRole('link', { name: /매대 스캔/ })
    expect(link).toHaveAttribute('href', '/aisle-scan')
    expect(link.querySelector('[aria-hidden="true"]')?.textContent).toBe('🛒')
  })
})
