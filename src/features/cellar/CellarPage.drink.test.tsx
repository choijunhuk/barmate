import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import CellarPage from './CellarPage'
import { useBarStore } from '../../stores/useBarStore'
import { useWineStore } from '../../stores/useWineStore'
import type { BarPlace, CellarEntry, Cocktail } from '../../types'

vi.mock('../../lib/analytics', () => ({ track: vi.fn() }))

const negroni = { id: 'negroni', name_ko: '네그로니' } as Cocktail

const addPlace: BarPlace = {
  kakao_id: 'p1',
  name: '테스트 바',
  address: '서울 어딘가 1',
  lat: 37.5,
  lng: 127,
  kind: 'cocktail',
  place_url: 'https://place.map.kakao.com/p1',
}

const PLACEHOLDER = '목록에 없으면 직접 입력'
const stored = () => JSON.parse(localStorage.getItem('winemate.cellar') ?? '[]') as CellarEntry[]

function renderPage(state?: unknown, probe = false) {
  return render(
    <MemoryRouter initialEntries={[{ pathname: '/cellar', state }]}>
      {probe && <StateProbe />}
      <Routes>
        <Route path="/cellar/*" element={<CellarPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

function StateProbe() {
  return <pre data-testid="state">{JSON.stringify(useLocation().state)}</pre>
}

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  vi.clearAllMocks()
  vi.stubEnv('VITE_KAKAO_MAP_KEY', '')
  useBarStore.setState({ spirits: [], cocktails: [negroni], loaded: true, error: null })
  useWineStore.setState({ wines: [], loaded: true })
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

describe('CellarPage addDrink', () => {
  it('kind+id가 목록에 있으면 그 술이 선택된 폼이 열린다', async () => {
    renderPage({ addDrink: { name: '네그로니', kind: 'cocktail', id: 'negroni' } })
    expect(await screen.findByText('네그로니')).toBeInTheDocument()
    expect(screen.getByText('칵테일')).toBeInTheDocument()
    expect(screen.queryByPlaceholderText(PLACEHOLDER)).toBeNull()
    expect(screen.getByRole('button', { name: '기록하기' })).toBeInTheDocument()
  })

  it('스캔에서 온 이름과 사진을 기록 폼에 준비한다', async () => {
    const photo = new File(['photo'], 'scan.jpg', { type: 'image/jpeg' })
    renderPage({ addDrink: { name: '새 위스키', photo } })
    expect(await screen.findByPlaceholderText(PLACEHOLDER)).toHaveValue('새 위스키')
    expect(screen.getByText('선택된 사진 · scan.jpg')).toBeInTheDocument()
    expect(stored()).toHaveLength(0)
    await userEvent.setup().click(screen.getByRole('button', { name: '사진 지우기' }))
    expect(screen.queryByText('선택된 사진 · scan.jpg')).toBeNull()
  })

  it('이름만 오면 직접 입력 칸에 이름', async () => {
    renderPage({ addDrink: { name: '얼그레이 하이볼' } })
    expect(await screen.findByPlaceholderText(PLACEHOLDER)).toHaveValue('얼그레이 하이볼')
  })

  it('목록에 없는 id면 이름으로 대신한다', async () => {
    renderPage({ addDrink: { name: '없는 칵테일', kind: 'cocktail', id: 'nope' } })
    expect(await screen.findByPlaceholderText(PLACEHOLDER)).toHaveValue('없는 칵테일')
  })

  it('목록이 늦게 와도 선택이 적용된다', async () => {
    useBarStore.setState({ cocktails: [] })
    renderPage({ addDrink: { name: '네그로니', kind: 'cocktail', id: 'negroni' } })
    const input = await screen.findByPlaceholderText(PLACEHOLDER)
    expect(input).toHaveValue('')
    act(() => useBarStore.setState({ cocktails: [negroni] }))
    expect(await screen.findByText('칵테일')).toBeInTheDocument()
    expect(screen.queryByPlaceholderText(PLACEHOLDER)).toBeNull()
  })

  it('사용자가 먼저 입력했으면 늦게 온 목록이 덮지 않는다', async () => {
    const user = userEvent.setup()
    useBarStore.setState({ cocktails: [] })
    renderPage({ addDrink: { name: '네그로니', kind: 'cocktail', id: 'negroni' } })
    await user.type(await screen.findByPlaceholderText(PLACEHOLDER), '내가 쓴 술')
    act(() => useBarStore.setState({ cocktails: [negroni] }))
    expect(screen.getByPlaceholderText(PLACEHOLDER)).toHaveValue('내가 쓴 술')
    expect(screen.queryByText('칵테일')).toBeNull()
  })

  it('addPlace와 함께 오면 술과 장소가 둘 다 채워진다', async () => {
    renderPage({ addPlace, addDrink: { name: '네그로니', kind: 'cocktail', id: 'negroni' } })
    expect(await screen.findByText('📍 테스트 바')).toBeInTheDocument()
    expect(screen.getByText('네그로니')).toBeInTheDocument()
    expect(screen.getByText('칵테일')).toBeInTheDocument()
  })

  it('형식이 틀린 addDrink는 무시하고 폼을 열지 않는다', async () => {
    renderPage({ addDrink: { name: '   ' } })
    await screen.findByText('셀러 다이어리')
    expect(screen.queryByRole('button', { name: '기록하기' })).toBeNull()
    expect(screen.queryByPlaceholderText(PLACEHOLDER)).toBeNull()
  })

  it('state를 한 번 비운다(replace)', async () => {
    renderPage({ addDrink: { name: '네그로니', kind: 'cocktail', id: 'negroni' } }, true)
    expect(await screen.findByText('네그로니')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByTestId('state').textContent).toBe('null'))
    expect(screen.getByRole('button', { name: '기록하기' })).toBeInTheDocument() // 폼 유지
  })

  it('선택된 술이 그대로 저장된다', async () => {
    const user = userEvent.setup()
    renderPage({ addDrink: { name: '네그로니', kind: 'cocktail', id: 'negroni' } })
    await screen.findByText('네그로니')
    await user.click(screen.getByRole('button', { name: '기록하기' }))
    await waitFor(() => expect(stored()).toHaveLength(1))
    expect(stored()[0].cocktail_id).toBe('negroni')
  })

  it('저장 뒤 다시 열면 미리 채운 술이 없다', async () => {
    const user = userEvent.setup()
    renderPage({ addDrink: { name: '얼그레이 하이볼' } })
    await screen.findByDisplayValue('얼그레이 하이볼')
    await user.click(screen.getByRole('button', { name: '기록하기' }))
    await waitFor(() => expect(stored()).toHaveLength(1))
    await waitFor(() => expect(screen.queryByRole('button', { name: '기록하기' })).toBeNull())
    await user.click(screen.getByRole('button', { name: '+ 오늘 마신 술 기록' }))
    expect(await screen.findByPlaceholderText(PLACEHOLDER)).toHaveValue('')
  })

  it('취소 뒤 다시 열어도 미리 채운 술이 없다', async () => {
    const user = userEvent.setup()
    renderPage({ addDrink: { name: '얼그레이 하이볼' } })
    await screen.findByDisplayValue('얼그레이 하이볼')
    await user.click(screen.getByRole('button', { name: '취소' }))
    await user.click(screen.getByRole('button', { name: '+ 오늘 마신 술 기록' }))
    expect(await screen.findByPlaceholderText(PLACEHOLDER)).toHaveValue('')
  })
})

describe('review draft resume', () => {
  it('restores text after remount, then discards only when requested', async () => {
    const user = userEvent.setup()
    const first = renderPage({ addDrink: { name: '새 위스키' } })
    const name = await screen.findByPlaceholderText(PLACEHOLDER)
    await user.type(name, ' 2026')
    await user.click(screen.getByRole('button', { name: '5점' }))
    await user.type(screen.getByPlaceholderText(/한줄평/), '좋아요')
    await user.type(screen.getByPlaceholderText(/태그/), '선물')
    await waitFor(() => expect(localStorage.getItem('winemate.reviewDraft.latest')).toBeTruthy())
    first.unmount()
    renderPage()
    await user.click(await screen.findByRole('button', { name: '작성 중인 기록 이어 쓰기' }))
    expect(screen.getByPlaceholderText(PLACEHOLDER)).toHaveValue('새 위스키 2026')
    expect(screen.getByPlaceholderText(/한줄평/)).toHaveValue('좋아요')
    expect(screen.getByPlaceholderText(/태그/)).toHaveValue('선물')
    await user.click(screen.getByRole('button', { name: '초안 버리기' }))
    expect(localStorage.getItem('winemate.reviewDraft.latest')).toBeNull()
  })
})
