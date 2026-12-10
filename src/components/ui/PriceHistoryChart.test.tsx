import { render, screen, fireEvent } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import PriceHistoryChart from './PriceHistoryChart'

afterEach(() => vi.useRealTimers())

describe('PriceHistoryChart', () => {
  it('shows dated prices and spaces observations by their real dates', () => {
    render(<PriceHistoryChart points={[
      { date: '2026-01-01', price: 12000 },
      { date: '2026-01-02', price: 11000 },
      { date: '2026-01-31', price: 13000 },
    ]} />)

    const chart = screen.getByRole('img', { name: '기록 날짜별 최저가 추이' })
    const circles = [...chart.querySelectorAll('circle')]
    expect(circles.map((circle) => Number(circle.getAttribute('cx')))).toEqual([10, 20, 310])
    expect(screen.getByText('3일의 기록 · 최저 11,000원 · 최고 13,000원')).toBeInTheDocument()
    expect(screen.getAllByText('2026-01-31')).toHaveLength(2)
  })

  it('filters by recent days and explains absent or single observations', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-11T12:00:00Z'))
    render(<PriceHistoryChart points={[
      { date: '2026-01-01', price: 12000 },
      { date: '2026-12-10', price: 13000 },
    ]} />)

    fireEvent.click(screen.getByRole('button', { name: '90일' }))
    expect(screen.getByText('2026-12-10 · 13,000원')).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: '기록 날짜별 최저가 추이' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '전체' }))
    expect(screen.getByRole('img', { name: '기록 날짜별 최저가 추이' })).toBeInTheDocument()
  })

  it('does not draw a trend when there are no price records', () => {
    render(<PriceHistoryChart points={[]} />)
    expect(screen.getByText('이 기간에 기록된 가격이 없어요.')).toBeInTheDocument()
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })
})
