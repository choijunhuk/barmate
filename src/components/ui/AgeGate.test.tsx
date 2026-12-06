import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import AgeGate from './AgeGate'

beforeEach(() => {
  localStorage.clear()
})

describe('AgeGate', () => {
  it('asks in a labelled dialog that names BarMate', () => {
    render(<AgeGate />)
    const dialog = screen.getByRole('dialog', { name: '만 19세 이상인가요?' })
    expect(dialog).toHaveTextContent('BarMate는')
    expect(dialog).not.toHaveTextContent('WineMate')
    // 🔞(18)이 아니라 만 19세 배지
    expect(dialog).not.toHaveTextContent('🔞')
  })

  it('stays hidden once verified', () => {
    localStorage.setItem('winemate.age_verified', 'true')
    render(<AgeGate />)
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
