import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor, within, fireEvent, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useLocation, useNavigate } from 'react-router-dom'
import NearbyBarsPage from './NearbyBarsPage'
import { searchNearbyBars, toBarPlace } from '../../lib/places'
import type { NearbyBar } from '../../lib/places'
import { track } from '../../lib/analytics'
import { SEOUL_REGIONS } from '../../lib/geo'
import { useBarStore } from '../../stores/useBarStore'
import { useWineStore } from '../../stores/useWineStore'
import type { CellarEntry, Cocktail, Spirit } from '../../types'

vi.mock('../../lib/places', async () => {
  const actual = await vi.importActual<typeof import('../../lib/places')>('../../lib/places')
  return { ...actual, searchNearbyBars: vi.fn() }
})
vi.mock('../../lib/analytics', () => ({ track: vi.fn() }))
vi.mock('../../components/KakaoMap', () => ({
  default: (p: { markers: unknown[] }) => <div data-testid="map" data-count={p.markers.length} />,
}))

const search = vi.mocked(searchNearbyBars)

const bar = (id: string, name: string, kind: NearbyBar['kind'], distanceM: number, over: Partial<NearbyBar> = {}): NearbyBar => ({
  kakao_id: id,
  name,
  address: `${name} 주소`,
  lat: 37.5,
  lng: 127,
  kind,
  place_url: `https://place.map.kakao.com/${id}`,
  phone: '02-000-0000',
  distanceM,
  ...over,
})
const A = bar('a', '와인바 A', 'wine', 100)
const B = bar('b', '위스키바 B', 'whisky', 900)
const C = bar('c', '칵테일바 C', 'cocktail', 300)

const entry = (id: string, over: Partial<CellarEntry>): CellarEntry => ({
  id,
  user_id: 'u',
  wine_id: null,
  custom_wine_name: null,
  rating: 5,
  one_liner: '',
  photo_url: null,
  drank_at: '2026-07-01',
  opened_at: null,
  tags: [],
  ...over,
})

function setCellar(entries: CellarEntry[]) {
  localStorage.setItem('winemate.cellar', JSON.stringify(entries))
}

function StateProbe() {
  return <pre data-testid="state">{JSON.stringify(useLocation().state)}</pre>
}

function LocationProbe() {
  const loc = useLocation()
  const navigate = useNavigate()
  return (
    <>
      <pre data-testid="loc">{loc.pathname + loc.search}</pre>
      <button type="button" onClick={() => navigate(-1)}>
        probe-back
      </button>
    </>
  )
}

function renderPage(url = '/bars') {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route
          path="/bars"
          element={
            <>
              <NearbyBarsPage />
              <LocationProbe />
            </>
          }
        />
        <Route path="/cellar" element={<StateProbe />} />
        <Route path="/menu-scan" element={<StateProbe />} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  localStorage.clear()
  vi.clearAllMocks()
  vi.stubEnv('VITE_KAKAO_MAP_KEY', 'test')
  vi.stubGlobal('navigator', { ...navigator, geolocation: undefined })
  search.mockResolvedValue([A, B, C])
  useBarStore.setState({
    spirits: [{ id: 's-whisky', name_ko: '위스키 원', category: 'whisky' } as Spirit],
    cocktails: [{ id: 'c1', name_ko: '마티니' } as Cocktail],
    loaded: true,
    error: null,
  })
  useWineStore.setState({ wines: [], loaded: true })
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

const names = () =>
  screen.getAllByText(/^(와인|위스키|칵테일)바 [ABC]$/).map((el) => el.firstChild?.textContent)

describe('NearbyBarsPage', () => {
  it('shows the drink-driving notice', async () => {
    renderPage()
    expect(await screen.findByText('🚗 음주 후엔 운전하지 마세요')).toBeInTheDocument()
  })

  it('without a Kakao key shows the notice and visited bars, and never searches', async () => {
    vi.stubEnv('VITE_KAKAO_MAP_KEY', '')
    setCellar([entry('e1', { custom_wine_name: '하우스 와인', place: toBarPlace(bar('v', '테스트 와인바', 'wine', 0)) })])
    renderPage()
    expect(await screen.findByText('테스트 와인바')).toBeInTheDocument()
    expect(screen.getByText('지도 키가 설정되면 주변 바를 찾을 수 있어요')).toBeInTheDocument()
    expect(search).not.toHaveBeenCalled()
    expect(screen.queryByTestId('map')).toBeNull()
  })

  it('recommend tab shows the revisit section first, then taste order with a reason', async () => {
    setCellar([
      entry('e1', { spirit_id: 's-whisky' }),
      entry('e2', { spirit_id: 's-whisky' }),
      entry('e3', { cocktail_id: 'c1', place: toBarPlace(C) }),
    ])
    renderPage()
    const heading = await screen.findByText('⭐ 다시 갈 만한 곳')
    expect(screen.getByText('💡 최근 기록에서 위스키·브랜디를 가장 즐겼어요 (2잔)')).toBeInTheDocument()
    expect(names()).toEqual(['칵테일바 C', '위스키바 B', '와인바 A'])
    const section = heading.parentElement as HTMLElement
    expect(within(section).getByText('칵테일바 C')).toBeInTheDocument()
    expect(within(section).queryByText('위스키바 B')).toBeNull()
    expect(screen.getByText('⭐ 또 가고 싶은 곳 ★5.0')).toBeInTheDocument()
    expect(screen.getByText('내 기록: 마티니 ★5')).toBeInTheDocument()
  })

  it('?kind=whisky preselects the whisky tab and shows only whisky bars', async () => {
    renderPage('/bars?kind=whisky')
    expect(await screen.findByText('위스키바 B')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: '위스키바' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.queryByText('와인바 A')).toBeNull()
    expect(screen.queryByText('칵테일바 C')).toBeNull()
  })

  it('?kind=beer falls back to recommend', async () => {
    renderPage('/bars?kind=beer')
    await screen.findByText('와인바 A')
    expect(screen.getByRole('tab', { name: '추천' })).toHaveAttribute('aria-selected', 'true')
  })

  it('clicking a tab switches the list', async () => {
    renderPage()
    await screen.findByText('와인바 A')
    await userEvent.click(screen.getByRole('tab', { name: '와인바' }))
    expect(screen.getByRole('tab', { name: '와인바' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.queryByText('위스키바 B')).toBeNull()
  })

  it('switching tabs replaces the history entry and keeps kind in the url', async () => {
    renderPage()
    await screen.findByText('와인바 A')
    expect(screen.getByTestId('loc').textContent).toBe('/bars')
    await userEvent.click(screen.getByRole('tab', { name: '위스키바' }))
    expect(screen.getByTestId('loc').textContent).toBe('/bars?kind=whisky')
    await userEvent.click(screen.getByRole('tab', { name: '추천' }))
    expect(screen.getByTestId('loc').textContent).toBe('/bars')
    // push였다면 뒤로 가기로 ?kind=whisky가 돌아온다. replace면 /bars 이전 항목이 없어 그대로다.
    await userEvent.click(screen.getByRole('button', { name: 'probe-back' }))
    expect(screen.getByTestId('loc').textContent).toBe('/bars')
  })

  it('zero results offers 5km and searches with 5000', async () => {
    search.mockResolvedValueOnce([])
    renderPage()
    expect(await screen.findByText('반경 2km에서 바를 찾지 못했어요')).toBeInTheDocument()
    expect(search).toHaveBeenLastCalledWith(SEOUL_REGIONS[0], 2000)
    search.mockResolvedValueOnce([])
    await userEvent.click(screen.getByRole('button', { name: '5km로 넓혀 보기' }))
    await waitFor(() => expect(search).toHaveBeenLastCalledWith(SEOUL_REGIONS[0], 5000))
    expect(await screen.findByText('반경 5km에서 바를 찾지 못했어요')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '5km로 넓혀 보기' })).toBeNull()
  })

  it('search failure shows retry and searches again', async () => {
    search.mockRejectedValueOnce(new Error('boom'))
    renderPage()
    expect(await screen.findByText('주변 바를 불러오지 못했어요')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '다시 시도' }))
    expect(await screen.findByText('와인바 A')).toBeInTheDocument()
    expect(search).toHaveBeenCalledTimes(2)
  })

  it('여기서 마셨어요 navigates to /cellar with the place in history state', async () => {
    renderPage()
    const card = (await screen.findByText('와인바 A')).closest('[id^="bar-"]') as HTMLElement
    await userEvent.click(within(card).getByRole('button', { name: '여기서 마셨어요' }))
    const state = JSON.parse((await screen.findByTestId('state')).textContent ?? '')
    expect(state.addPlace).toEqual(toBarPlace(A))
    expect(Object.keys(state.addPlace)).toHaveLength(7)
  })

  it('메뉴판 보고 고르기 navigates to /menu-scan with the place in history state', async () => {
    renderPage()
    const card = (await screen.findByText('와인바 A')).closest('[id^="bar-"]') as HTMLElement
    await userEvent.click(within(card).getByRole('button', { name: '메뉴판 보고 고르기' }))
    const state = JSON.parse((await screen.findByTestId('state')).textContent ?? '')
    expect(state.place).toEqual(toBarPlace(A))
    expect(state.addPlace).toBeUndefined()
  })

  it('카카오맵에서 보기 is a link only for kakao place urls', async () => {
    search.mockResolvedValue([A, bar('x', '악성 바', 'wine', 200, { place_url: 'https://evil.example/x' })])
    renderPage()
    const evil = (await screen.findByText('악성 바')).closest('[id^="bar-"]') as HTMLElement
    expect(within(evil).queryByRole('link', { name: '카카오맵에서 보기' })).toBeNull()
    const ok = screen.getByText('와인바 A').closest('[id^="bar-"]') as HTMLElement
    const link = within(ok).getByRole('link', { name: '카카오맵에서 보기' })
    expect(link).toHaveAttribute('href', A.place_url)
    expect(link).toHaveAttribute('rel', 'noreferrer')
    expect(link).toHaveAttribute('target', '_blank')
  })

  it('ignores a stale search result after the center changes', async () => {
    let resolveFirst!: (v: NearbyBar[]) => void
    search.mockImplementationOnce(() => new Promise<NearbyBar[]>((r) => (resolveFirst = r)))
    search.mockResolvedValueOnce([B])
    renderPage()
    const select = await screen.findByLabelText(/지역을 선택하세요/)
    await waitFor(() => expect(search).toHaveBeenCalledTimes(1))
    fireEvent.change(select, { target: { value: '1' } })
    expect(await screen.findByText('위스키바 B')).toBeInTheDocument()
    expect(search).toHaveBeenLastCalledWith(SEOUL_REGIONS[1], 2000)
    resolveFirst([A])
    await new Promise((r) => setTimeout(r, 20))
    expect(screen.queryByText('와인바 A')).toBeNull()
    expect(screen.getByText('위스키바 B')).toBeInTheDocument()
  })

  it('tracks bars_view with only tab and count', async () => {
    renderPage()
    await screen.findByText('와인바 A')
    expect(track).toHaveBeenCalledWith('bars_view', { tab: 'recommend', count: 3 })
    const props = vi.mocked(track).mock.calls[0][1] as Record<string, unknown>
    expect(Object.keys(props).sort()).toEqual(['count', 'tab'])
  })

  it('no taste shows the hint', async () => {
    renderPage()
    expect(await screen.findByText('기록이 쌓이면 취향순으로 바뀌어요')).toBeInTheDocument()
  })

  it('renders the map only when there are items', async () => {
    renderPage()
    expect(await screen.findByTestId('map')).toHaveAttribute('data-count', '3')
  })

  describe('location watchdog', () => {
    afterEach(() => vi.useRealTimers())

    it('searches the default region after 8s without an answer, and still re-centers on a late position', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      let onSuccess!: (p: { coords: { latitude: number; longitude: number } }) => void
      vi.stubGlobal('navigator', {
        ...navigator,
        geolocation: { getCurrentPosition: (ok: typeof onSuccess) => (onSuccess = ok) },
      })
      renderPage()
      await act(async () => {
        await vi.advanceTimersByTimeAsync(7_999)
      })
      expect(search).not.toHaveBeenCalled()
      await act(async () => {
        await vi.advanceTimersByTimeAsync(2)
      })
      expect(search).toHaveBeenCalledTimes(1)
      expect(search).toHaveBeenLastCalledWith(SEOUL_REGIONS[0], 2000)
      await act(async () => {
        onSuccess({ coords: { latitude: 37.1, longitude: 127.1 } })
      })
      expect(search).toHaveBeenCalledTimes(2)
      expect(search).toHaveBeenLastCalledWith({ lat: 37.1, lng: 127.1 }, 2000)
    })

    it('clears the watchdog once the position resolves and on unmount', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      vi.stubGlobal('navigator', {
        ...navigator,
        geolocation: {
          getCurrentPosition: (ok: (p: { coords: { latitude: number; longitude: number } }) => void) =>
            ok({ coords: { latitude: 37.2, longitude: 127.2 } }),
        },
      })
      const view = renderPage()
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0)
      })
      expect(search).toHaveBeenCalledTimes(1)
      expect(search).toHaveBeenLastCalledWith({ lat: 37.2, lng: 127.2 }, 2000)
      await act(async () => {
        await vi.advanceTimersByTimeAsync(9_000)
      })
      expect(search).toHaveBeenCalledTimes(1)
      view.unmount()
      expect(vi.getTimerCount()).toBe(0)
    })
  })

  it('clicking 여기서 마셨어요 does not track bars_record_visit', async () => {
    renderPage()
    const card = (await screen.findByText('와인바 A')).closest('[id^="bar-"]') as HTMLElement
    await userEvent.click(within(card).getByRole('button', { name: '여기서 마셨어요' }))
    await screen.findByTestId('state')
    expect(vi.mocked(track).mock.calls.some(([e]) => e === 'bars_record_visit')).toBe(false)
  })

  describe('without a Kakao key', () => {
    beforeEach(() => {
      vi.stubEnv('VITE_KAKAO_MAP_KEY', '')
      setCellar([
        entry('e1', { custom_wine_name: '하우스 와인', place: toBarPlace(bar('v1', '가본 와인바', 'wine', 0)) }),
        entry('e2', { cocktail_id: 'c1', place: toBarPlace(bar('v2', '가본 칵테일바', 'cocktail', 0)) }),
      ])
    })

    it('renders tabs and selects the kind from the url', async () => {
      renderPage('/bars?kind=cocktail')
      expect(await screen.findByRole('tab', { name: '칵테일바' })).toHaveAttribute('aria-selected', 'true')
      expect(track).not.toHaveBeenCalled()
    })

    it('kind tab with no visited bars of that kind names the kind in the empty copy', async () => {
      renderPage('/bars?kind=whisky')
      expect(await screen.findByText('가본 위스키바가 아직 없어요')).toBeInTheDocument()
      expect(screen.queryByText('가본 바가 아직 없어요')).toBeNull()
      await userEvent.click(screen.getByRole('tab', { name: '와인바' }))
      expect(screen.getByText('가본 와인바')).toBeInTheDocument()
    })

    it('recommend tab with no visits keeps the generic empty copy', async () => {
      setCellar([])
      renderPage()
      expect(await screen.findByText('가본 바가 아직 없어요')).toBeInTheDocument()
    })

    it('kind tab shows only that kind; recommend shows all', async () => {
      renderPage('/bars?kind=cocktail')
      expect(await screen.findByText('가본 칵테일바')).toBeInTheDocument()
      expect(screen.queryByText('가본 와인바')).toBeNull()
      await userEvent.click(screen.getByRole('tab', { name: '추천' }))
      expect(await screen.findByText('가본 와인바')).toBeInTheDocument()
      expect(screen.getByText('가본 칵테일바')).toBeInTheDocument()
    })
  })
})
