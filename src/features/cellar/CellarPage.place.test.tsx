import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import CellarPage from './CellarPage'
import { data } from '../../lib/data'
import { searchBarsByKeyword } from '../../lib/places'
import type { NearbyBar } from '../../lib/places'
import { track } from '../../lib/analytics'
import { useBarStore } from '../../stores/useBarStore'
import { useWineStore } from '../../stores/useWineStore'
import type { BarPlace, CellarEntry } from '../../types'

vi.mock('../../lib/places', async () => {
  const actual = await vi.importActual<typeof import('../../lib/places')>('../../lib/places')
  return { ...actual, searchBarsByKeyword: vi.fn() }
})
vi.mock('../../lib/analytics', () => ({ track: vi.fn() }))

const search = vi.mocked(searchBarsByKeyword)

const addPlace: BarPlace = {
  kakao_id: 'p1',
  name: '테스트 바',
  address: '서울 어딘가 1',
  lat: 37.5,
  lng: 127,
  kind: 'cocktail',
  place_url: 'https://place.map.kakao.com/p1',
}

const found: NearbyBar = { ...addPlace, kakao_id: 'p2', name: '검색된 와인바', kind: 'wine', phone: '', distanceM: 100 }

const entry = (id: string, over: Partial<CellarEntry>): CellarEntry => ({
  id,
  user_id: 'u',
  wine_id: null,
  custom_wine_name: '하우스 와인',
  rating: 4,
  one_liner: '',
  photo_url: null,
  drank_at: '2026-07-01',
  opened_at: null,
  tags: [],
  ...over,
})

function renderPage(state?: unknown) {
  return render(
    <MemoryRouter initialEntries={[{ pathname: '/cellar', state }]}>
      <Routes>
        <Route path="/cellar/*" element={<CellarPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

function StateProbe() {
  return <pre data-testid="state">{JSON.stringify(useLocation().state)}</pre>
}

const CHIP = '📍 테스트 바'
const stored = () => JSON.parse(localStorage.getItem('winemate.cellar') ?? '[]') as CellarEntry[]

beforeEach(() => {
  localStorage.clear()
  vi.clearAllMocks()
  vi.stubEnv('VITE_KAKAO_MAP_KEY', '')
  useBarStore.setState({ spirits: [], cocktails: [], loaded: true, error: null })
  useWineStore.setState({ wines: [], loaded: true })
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

describe('CellarPage place', () => {
  it('opens the form prefilled from addPlace state', async () => {
    renderPage({ addPlace })
    expect(await screen.findByText(CHIP)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '기록하기' })).toBeInTheDocument()
  })

  it('does not re-apply the place after cancel and reopen', async () => {
    const user = userEvent.setup()
    renderPage({ addPlace })
    expect(await screen.findByText(CHIP)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '취소' }))
    expect(screen.queryByText(CHIP)).toBeNull()
    await user.click(screen.getByRole('button', { name: '+ 오늘 마신 와인 기록' }))
    expect(await screen.findByRole('button', { name: '기록하기' })).toBeInTheDocument()
    expect(screen.queryByText(/📍/)).toBeNull()
  })

  it('does not re-apply the place after saving and reopening', async () => {
    const user = userEvent.setup()
    renderPage({ addPlace })
    await user.type(await screen.findByPlaceholderText('목록에 없으면 직접 입력'), '하이볼')
    await user.click(screen.getByRole('button', { name: '기록하기' }))
    await waitFor(() => expect(stored()).toHaveLength(1))
    await waitFor(() => expect(screen.queryByRole('button', { name: '기록하기' })).toBeNull())
    await user.click(screen.getByRole('button', { name: '+ 오늘 마신 와인 기록' }))
    await screen.findByRole('button', { name: '기록하기' })
    // 목록의 저장된 기록 하나만 남고, 새 폼에는 칩이 없다
    expect(screen.getAllByText(CHIP)).toHaveLength(1)
    expect(screen.queryByRole('button', { name: '장소 지우기' })).toBeNull()
  })

  it('clears location.state once after consuming addPlace', async () => {
    render(
      <MemoryRouter initialEntries={[{ pathname: '/cellar', state: { addPlace } }]}>
        <StateProbe />
        <Routes>
          <Route path="/cellar/*" element={<CellarPage />} />
        </Routes>
      </MemoryRouter>,
    )
    expect(await screen.findByText(CHIP)).toBeInTheDocument()
    await waitFor(() => expect(screen.getByTestId('state').textContent).toBe('null'))
    expect(screen.getByText(CHIP)).toBeInTheDocument() // 폼은 그대로 유지
  })

  it('ignores a malformed addPlace state', async () => {
    renderPage({ addPlace: { name: 'x' } })
    await screen.findByText('셀러 다이어리')
    expect(screen.queryByText(/📍/)).toBeNull()
    expect(screen.queryByRole('button', { name: '기록하기' })).toBeNull()
  })

  it('saves the place and tracks bars_record_visit with only kind', async () => {
    const user = userEvent.setup()
    renderPage({ addPlace })
    await user.type(await screen.findByPlaceholderText('목록에 없으면 직접 입력'), '하이볼')
    await user.click(screen.getByRole('button', { name: '기록하기' }))
    await waitFor(() => expect(stored()).toHaveLength(1))
    expect(stored()[0].place).toEqual(addPlace)
    expect(track).toHaveBeenCalledTimes(1)
    expect(track).toHaveBeenCalledWith('bars_record_visit', { kind: 'cocktail' })
  })

  it('saves without a place key when no place is chosen', async () => {
    const spy = vi.spyOn(data, 'addCellarEntry')
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: '+ 오늘 마신 와인 기록' }))
    await user.type(screen.getByPlaceholderText('목록에 없으면 직접 입력'), '하우스')
    await user.click(screen.getByRole('button', { name: '기록하기' }))
    await waitFor(() => expect(spy).toHaveBeenCalledTimes(1))
    expect('place' in spy.mock.calls[0][0]).toBe(false)
    expect(track).not.toHaveBeenCalledWith('bars_record_visit', expect.anything())
  })

  it('clearing the chip saves without a place', async () => {
    const spy = vi.spyOn(data, 'addCellarEntry')
    const user = userEvent.setup()
    renderPage({ addPlace })
    await user.click(await screen.findByRole('button', { name: '장소 지우기' }))
    expect(screen.queryByText(CHIP)).toBeNull()
    await user.type(screen.getByPlaceholderText('목록에 없으면 직접 입력'), '하우스')
    await user.click(screen.getByRole('button', { name: '기록하기' }))
    await waitFor(() => expect(spy).toHaveBeenCalledTimes(1))
    expect('place' in spy.mock.calls[0][0]).toBe(false)
    expect(track).not.toHaveBeenCalledWith('bars_record_visit', expect.anything())
  })

  it('바 찾기 selects a search result', async () => {
    vi.stubEnv('VITE_KAKAO_MAP_KEY', 'test')
    search.mockResolvedValue([found])
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: '+ 오늘 마신 와인 기록' }))
    await user.click(screen.getByRole('button', { name: '바 찾기' }))
    await user.type(screen.getByLabelText('바 이름 검색'), '와인')
    await user.click(screen.getByRole('button', { name: '검색' }))
    await user.click(await screen.findByRole('button', { name: '검색된 와인바 · 와인바 · 서울 어딘가 1' }))
    expect(screen.getByText('📍 검색된 와인바')).toBeInTheDocument()
    expect(search.mock.calls[0][0]).toBe('와인')
  })

  it('shows empty and error messages for 바 찾기', async () => {
    vi.stubEnv('VITE_KAKAO_MAP_KEY', 'test')
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: '+ 오늘 마신 와인 기록' }))
    await user.click(screen.getByRole('button', { name: '바 찾기' }))
    await user.type(screen.getByLabelText('바 이름 검색'), '없음')
    search.mockResolvedValueOnce([])
    await user.click(screen.getByRole('button', { name: '검색' }))
    expect(await screen.findByText('검색 결과가 없어요')).toBeInTheDocument()
    search.mockRejectedValueOnce(new Error('x'))
    await user.click(screen.getByRole('button', { name: '검색' }))
    expect(await screen.findByText('바를 찾지 못했어요. 다시 시도해 주세요')).toBeInTheDocument()
  })

  it('disables 검색 for a blank query and ignores an empty Enter submit', async () => {
    vi.stubEnv('VITE_KAKAO_MAP_KEY', 'test')
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: '+ 오늘 마신 와인 기록' }))
    await user.click(screen.getByRole('button', { name: '바 찾기' }))
    const submit = screen.getByRole('button', { name: '검색' })
    expect(submit).toBeDisabled()
    await user.type(screen.getByLabelText('바 이름 검색'), '   {Enter}')
    expect(submit).toBeDisabled()
    expect(search).not.toHaveBeenCalled()
    await user.type(screen.getByLabelText('바 이름 검색'), '와인')
    expect(submit).toBeEnabled()
  })

  it('ignores re-submits while a search is loading', async () => {
    vi.stubEnv('VITE_KAKAO_MAP_KEY', 'test')
    let resolve!: (v: NearbyBar[]) => void
    search.mockImplementation(() => new Promise<NearbyBar[]>((r) => (resolve = r)))
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: '+ 오늘 마신 와인 기록' }))
    await user.click(screen.getByRole('button', { name: '바 찾기' }))
    await user.type(screen.getByLabelText('바 이름 검색'), '와인{Enter}{Enter}')
    await waitFor(() => expect(search).toHaveBeenCalledTimes(1))
    await user.type(screen.getByLabelText('바 이름 검색'), '{Enter}')
    expect(search).toHaveBeenCalledTimes(1)
    resolve([found])
    expect(await screen.findByRole('button', { name: /검색된 와인바/ })).toBeInTheDocument()
  })

  it('hides 바 찾기 without a Kakao key', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: '+ 오늘 마신 와인 기록' }))
    expect(screen.queryByRole('button', { name: '바 찾기' })).toBeNull()
    expect(screen.queryByText('어디서 마셨나요?')).toBeNull()
  })

  it('list shows 📍 name and links only kakao urls', async () => {
    localStorage.setItem(
      'winemate.cellar',
      JSON.stringify([
        entry('e1', { place: addPlace }),
        entry('e2', { place: { ...addPlace, name: '수상한 바', place_url: 'javascript:alert(1)' } }),
      ]),
    )
    renderPage()
    const link = await screen.findByRole('link', { name: '📍 테스트 바' })
    expect(link).toHaveAttribute('href', addPlace.place_url)
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noreferrer')
    expect(screen.getByText('📍 수상한 바')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: '📍 수상한 바' })).toBeNull()
  })

  it('entries without a place still render', async () => {
    localStorage.setItem('winemate.cellar', JSON.stringify([entry('e1', {})]))
    renderPage()
    expect(await screen.findByText('하우스 와인')).toBeInTheDocument()
    expect(screen.queryByText(/📍/)).toBeNull()
  })
})
