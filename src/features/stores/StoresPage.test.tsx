// Phase 4 게이트: 위치 권한 거부 시 지역 선택 드롭다운 폴백
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import StoresPage from './StoresPage'

beforeEach(() => {
  // jsdom에 geolocation 없음 → getCurrentPosition이 null 반환 → 폴백 경로
  vi.stubGlobal('navigator', { ...navigator, geolocation: undefined })
})

describe('StoresPage 폴백', () => {
  it('위치 권한 없음 → 지역 드롭다운 렌더', async () => {
    render(
      <MemoryRouter initialEntries={['/stores']}>
        <StoresPage />
      </MemoryRouter>,
    )
    expect(await screen.findByLabelText(/지역을 선택하세요/)).toBeInTheDocument()
    // 매장 리스트도 함께 렌더 (지도 키 없어도 리스트는 항상)
    expect(await screen.findAllByText(/스마트오더|매장/)).toBeTruthy()
  })

  it('법적 고지 문구 표시', async () => {
    render(
      <MemoryRouter initialEntries={['/stores']}>
        <StoresPage />
      </MemoryRouter>,
    )
    expect(await screen.findByText(/매장 픽업/)).toBeInTheDocument()
  })

  it('?spirit= → 그 스피릿 재고가 있는 매장만', async () => {
    render(
      <MemoryRouter initialEntries={['/stores?spirit=johnnie-walker-red']}>
        <StoresPage />
      </MemoryRouter>,
    )
    expect(await screen.findByText('조니워커 레드 레이블')).toBeInTheDocument()
    expect(screen.getByText(/재고가 있는 매장이에요/)).toBeInTheDocument()
    expect(await screen.findByText('코스트코 상봉점')).toBeInTheDocument()
    // 시드에 이 스피릿 재고 기록이 없는 매장은 빠진다
    expect(screen.queryByText('GS25 강남역점')).not.toBeInTheDocument()
  })

  it('links to nearby bars', async () => {
    render(
      <MemoryRouter initialEntries={['/stores']}>
        <StoresPage />
      </MemoryRouter>,
    )
    const link = await screen.findByRole('link', { name: /주변 바/ })
    expect(link).toHaveAttribute('href', '/bars')
  })
})
