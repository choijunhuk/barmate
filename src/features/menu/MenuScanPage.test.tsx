import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import MenuScanPage from './MenuScanPage'
import { clearMenuSession } from './menuSession'
import { aiAvailable, scanMenu } from '../../lib/ai'
import { AiError } from '../../lib/ai'
import { compressImage, PhotoError } from '../../lib/cellar'
import { MENU_IMAGE } from '../../lib/ai/menu'
import type { MenuItem } from '../../lib/ai/menu'
import { track } from '../../lib/analytics'
import { useBarStore } from '../../stores/useBarStore'
import { useWineStore } from '../../stores/useWineStore'
import { useProfileStore } from '../../stores/useProfileStore'
import type { CellarEntry, Cocktail } from '../../types'

vi.mock('../../lib/ai', async () => {
  const actual = await vi.importActual<typeof import('../../lib/ai')>('../../lib/ai')
  return { ...actual, aiAvailable: vi.fn(), scanMenu: vi.fn() }
})
vi.mock('../../lib/cellar', async () => {
  const actual = await vi.importActual<typeof import('../../lib/cellar')>('../../lib/cellar')
  return { ...actual, compressImage: vi.fn() }
})
vi.mock('../../lib/analytics', () => ({ track: vi.fn() }))

const available = vi.mocked(aiAvailable)
const scan = vi.mocked(scanMenu)
const compress = vi.mocked(compressImage)

const place = {
  kakao_id: 'p1',
  name: '테스트 칵테일바',
  address: '서울 어딘가 1',
  lat: 37.5,
  lng: 127,
  kind: 'cocktail',
  place_url: 'https://place.map.kakao.com/p1',
}

const mi = (o: Partial<MenuItem> & { name: string }): MenuItem => ({
  name_ko: null,
  kind: 'other',
  base: null,
  sweetness: null,
  strength: null,
  price_krw: null,
  desc: null,
  ...o,
})

const NEGRONI = mi({ name: 'Negroni', name_ko: '네그로니', kind: 'cocktail', base: 'gin', price_krw: 18000 })
const MOJITO = mi({ name: 'Mojito', name_ko: '모히토', kind: 'cocktail', base: 'rum', price_krw: 15000 })
const HOUSE = mi({ name: 'House Chardonnay', kind: 'wine' })
const PAGE1 = [NEGRONI, MOJITO, HOUSE]

const entry = (id: string, o: Partial<CellarEntry>): CellarEntry => ({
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
  ...o,
})

const localToday = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const setCellar = (entries: CellarEntry[]) => localStorage.setItem('winemate.cellar', JSON.stringify(entries))
const likesNegroniDislikesMojito = () =>
  setCellar([entry('e1', { cocktail_id: 'negroni', rating: 5 }), entry('e2', { cocktail_id: 'mojito', rating: 2 })])

function StateProbe() {
  return <pre data-testid="state">{JSON.stringify(useLocation().state)}</pre>
}

function renderPage(state?: unknown) {
  return render(
    <MemoryRouter initialEntries={[{ pathname: '/menu-scan', state }]}>
      <Routes>
        <Route path="/menu-scan" element={<MenuScanPage />} />
        <Route path="/cellar" element={<StateProbe />} />
        <Route path="/settings/ai" element={<p>ai-settings</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

const photo = () => new File(['x'], 'menu.jpg', { type: 'image/jpeg' })
const user = () => userEvent.setup()

async function scanFirst(u = user()) {
  await u.upload(await screen.findByLabelText('메뉴판 사진 선택'), photo())
}

beforeEach(() => {
  localStorage.clear()
  clearMenuSession()
  vi.clearAllMocks()
  available.mockReturnValue(true)
  compress.mockResolvedValue(new Blob(['c']))
  scan.mockResolvedValue(PAGE1)
  useBarStore.setState({
    spirits: [],
    cocktails: [
      { id: 'negroni', name_ko: '네그로니', name_en: 'Negroni', sweetness: 4, base_spirit_category: 'gin' } as Cocktail,
      { id: 'mojito', name_ko: '모히토', name_en: 'Mojito', sweetness: 3, base_spirit_category: 'rum' } as Cocktail,
    ],
    loaded: true,
    error: null,
  })
  useWineStore.setState({ wines: [], loaded: true, error: null })
  useProfileStore.setState({ profile: null, loaded: true, error: null })
})

describe('MenuScanPage', () => {
  it('without a key shows AiKeyRequired with the settings link', () => {
    available.mockReturnValue(false)
    renderPage()
    expect(screen.getByRole('heading', { name: '메뉴판 스캔' })).toBeInTheDocument()
    expect(screen.getByText('AI 키를 등록하면 메뉴판을 찍어 내 취향에 맞는 술을 골라드려요')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'AI 키 등록하기' })).toHaveAttribute('href', '/settings/ai')
    expect(screen.queryByLabelText('메뉴판 사진 선택')).toBeNull()
  })

  it('compresses with MENU_IMAGE, reads the menu, and shows picks and the full menu', async () => {
    likesNegroniDislikesMojito()
    renderPage(undefined)
    expect(screen.getByRole('heading', { name: '메뉴판 스캔' })).toBeInTheDocument()
    expect(screen.getByText('메뉴판 사진만 AI 회사로 보내고, 내 기록은 보내지 않아요')).toBeInTheDocument()
    const file = photo()
    await user().upload(await screen.findByLabelText('메뉴판 사진 선택'), file)

    const picks = await screen.findByRole('region', { name: '오늘의 추천' })
    expect(compress).toHaveBeenCalledWith(file, MENU_IMAGE)
    expect(scan).toHaveBeenCalledTimes(1)
    expect(within(picks).getByText('네그로니')).toBeInTheDocument()
    expect(within(picks).getByText('Negroni')).toBeInTheDocument()
    expect(within(picks).getByText('18,000원')).toBeInTheDocument()
    expect(within(picks).getByText(/전에 ★5 줬어요/)).toBeInTheDocument()
    const all = screen.getByRole('region', { name: '메뉴 전체 (3)' })
    expect(within(all).getByText('칵테일')).toBeInTheDocument()
    expect(within(all).getByText('와인')).toBeInTheDocument()
    expect(within(all).getByText('House Chardonnay')).toBeInTheDocument()
    expect(screen.getByText('AI가 읽은 결과라 이름·가격이 틀릴 수 있어요. 주문 전에 메뉴판을 확인하세요')).toBeInTheDocument()
  })

  it('tracks only three numbers', async () => {
    likesNegroniDislikesMojito()
    renderPage()
    await scanFirst()
    await screen.findByRole('region', { name: '오늘의 추천' })
    await waitFor(() => expect(track).toHaveBeenCalledWith('menu_scan', { items: 3, picks: 1, pages: 1 }))
    expect(track).toHaveBeenCalledTimes(1)
  })

  it('shows the zero-result message and keeps the session empty', async () => {
    scan.mockResolvedValue([])
    renderPage()
    await scanFirst()
    expect(
      await screen.findByText('메뉴를 찾지 못했어요. 메뉴판 글씨가 화면에 꽉 차게, 밝은 곳에서 다시 찍어보세요.'),
    ).toBeInTheDocument()
    expect(track).not.toHaveBeenCalled()
    expect(screen.getByLabelText('메뉴판 사진 선택')).toBeEnabled()
  })

  it('without taste signal shows guidance with two links and still lists the menu', async () => {
    renderPage()
    await scanFirst()
    expect(
      await screen.findByText(/아직 취향 정보가 없어요. 마신 술을 기록하거나 취향 테스트를 하면 골라드려요/),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '취향 테스트' })).toHaveAttribute('href', '/onboarding')
    expect(screen.getByRole('link', { name: '셀러 기록' })).toHaveAttribute('href', '/cellar')
    expect(screen.getByText('House Chardonnay')).toBeInTheDocument()
    expect(track).toHaveBeenCalledWith('menu_scan', { items: 3, picks: 0, pages: 1 })
  })

  it('with signal but no pick shows the no-pick message', async () => {
    setCellar([entry('e2', { cocktail_id: 'mojito', rating: 2 })])
    scan.mockResolvedValue([MOJITO])
    renderPage()
    await scanFirst()
    expect(
      await screen.findByText('메뉴에서 취향에 딱 맞는 술을 찾지 못했어요. 아래 목록에서 골라보세요'),
    ).toBeInTheDocument()
    expect(screen.queryByText(/아직 취향 정보가 없어요/)).toBeNull()
  })

  it('flags items rated 2 or lower with a warning badge, never as a pick', async () => {
    likesNegroniDislikesMojito()
    renderPage()
    await scanFirst()
    const picks = await screen.findByRole('region', { name: '오늘의 추천' })
    expect(within(picks).queryByText('모히토')).toBeNull()
    const all = screen.getByRole('region', { name: '메뉴 전체 (3)' })
    expect(within(all).getByText('⚠ 전에 ★2')).toBeInTheDocument()
    expect(within(all).getAllByText(/^⚠/)).toHaveLength(1)
  })

  it('a drink recorded tonight stays out of picks by default; the toggle brings it back and is remembered', async () => {
    setCellar([entry('e1', { cocktail_id: 'negroni', rating: 5, drank_at: localToday() })])
    renderPage()
    await scanFirst()
    const picks = await screen.findByRole('region', { name: '오늘의 추천' })
    const toggle = await within(picks).findByRole('checkbox', { name: '오늘 마신 술도 추천에 넣기' })
    expect(toggle).not.toBeChecked()
    expect(within(picks).queryByText('네그로니')).toBeNull()
    const all = screen.getByRole('region', { name: '메뉴 전체 (3)' })
    expect(within(all).getByText('오늘 마셨어요')).toBeInTheDocument()

    await user().click(toggle)
    expect(await within(picks).findByText('네그로니')).toBeInTheDocument()
    expect(within(picks).getByText(/오늘 ★5 줬어요/)).toBeInTheDocument()
    expect(localStorage.getItem('winemate.menuIncludeTonight')).toBe('1')

    await user().click(toggle)
    await waitFor(() => expect(within(picks).queryByText('네그로니')).toBeNull())
    expect(localStorage.getItem('winemate.menuIncludeTonight')).toBeNull()
  })

  it('the include-tonight choice carries over to the next visit', async () => {
    localStorage.setItem('winemate.menuIncludeTonight', '1')
    setCellar([entry('e1', { cocktail_id: 'negroni', rating: 5, drank_at: localToday() })])
    renderPage()
    await scanFirst()
    const picks = await screen.findByRole('region', { name: '오늘의 추천' })
    expect(await within(picks).findByText('네그로니')).toBeInTheDocument()
    expect(within(picks).getByRole('checkbox', { name: '오늘 마신 술도 추천에 넣기' })).toBeChecked()
  })

  it('a drink rated 2 or lower tonight is flagged with 오늘 in its badge', async () => {
    setCellar([entry('e1', { cocktail_id: 'mojito', rating: 2, drank_at: localToday() })])
    renderPage()
    await scanFirst()
    const all = await screen.findByRole('region', { name: '메뉴 전체 (3)' })
    expect(await within(all).findByText('⚠ 오늘 ★2')).toBeInTheDocument()
    expect(within(all).queryByText('오늘 마셨어요')).toBeNull()
  })

  it('without tonight records there is no include-tonight toggle', async () => {
    likesNegroniDislikesMojito()
    renderPage()
    await scanFirst()
    const picks = await screen.findByRole('region', { name: '오늘의 추천' })
    await within(picks).findByText('네그로니')
    expect(within(picks).queryByRole('checkbox')).toBeNull()
  })

  it('analytics picks leaves out tonight drinks by default', async () => {
    setCellar([entry('e1', { cocktail_id: 'negroni', rating: 5, drank_at: localToday() })])
    renderPage()
    await scanFirst()
    // 네그로니(오늘 마심)는 빠지고 모히토(자주 즐기는 칵테일)만 추천
    await waitFor(() => expect(track).toHaveBeenCalledWith('menu_scan', { items: 3, picks: 1, pages: 1 }))
  })

  it('analytics picks counts tonight drinks when the toggle is on', async () => {
    localStorage.setItem('winemate.menuIncludeTonight', '1')
    setCellar([entry('e1', { cocktail_id: 'negroni', rating: 5, drank_at: localToday() })])
    renderPage()
    await scanFirst()
    await waitFor(() => expect(track).toHaveBeenCalledWith('menu_scan', { items: 3, picks: 2, pages: 1 }))
  })

  it('when only a tonight drink would fit, the empty state points at the toggle', async () => {
    setCellar([entry('e1', { cocktail_id: 'negroni', rating: 5, drank_at: localToday() })])
    scan.mockResolvedValue([NEGRONI])
    renderPage()
    await scanFirst()
    const picks = await screen.findByRole('region', { name: '오늘의 추천' })
    expect(
      await within(picks).findByText('오늘 마신 술을 빼고 나니 딱 맞는 술이 없어요. 위에서 체크하면 다시 넣을 수 있어요'),
    ).toBeInTheDocument()
    await user().click(within(picks).getByRole('checkbox', { name: '오늘 마신 술도 추천에 넣기' }))
    expect(await within(picks).findByText('네그로니')).toBeInTheDocument()
  })

  it('a tonight drink rated 2 or lower keeps the plain no-pick message', async () => {
    setCellar([entry('e1', { cocktail_id: 'mojito', rating: 2, drank_at: localToday() })])
    scan.mockResolvedValue([MOJITO])
    renderPage()
    await scanFirst()
    expect(
      await screen.findByText('메뉴에서 취향에 딱 맞는 술을 찾지 못했어요. 아래 목록에서 골라보세요'),
    ).toBeInTheDocument()
    expect(screen.queryByText(/오늘 마신 술을 빼고 나니/)).toBeNull()
  })

  it('while adding a page the button shows the progress text and the top upload box stays hidden', async () => {
    likesNegroniDislikesMojito()
    const { container } = renderPage()
    const u = user()
    await scanFirst(u)
    await screen.findByRole('region', { name: '오늘의 추천' })

    let release: (v: MenuItem[]) => void = () => {}
    scan.mockReturnValueOnce(new Promise<MenuItem[]>((r) => (release = r)))
    await u.upload(screen.getByLabelText('다음 페이지 사진 선택'), photo())

    const busyButton = await screen.findByRole('button', { name: '메뉴 읽는 중…' })
    expect(busyButton).toBeDisabled()
    expect(screen.getAllByText('메뉴 읽는 중…')).toHaveLength(1)
    expect(screen.queryByLabelText('메뉴판 사진 선택')).toBeNull()
    expect(screen.queryByText('메뉴판 찍기 / 갤러리에서 선택')).toBeNull()
    expect(screen.getByRole('button', { name: '다시 찍기' })).toBeDisabled()

    release([mi({ name: 'Daiquiri', kind: 'cocktail' })])
    await waitFor(() => expect(screen.queryByText('메뉴 읽는 중…')).toBeNull())
    expect(screen.getByRole('button', { name: '다음 페이지 추가' })).toBeEnabled()
    expect(container.querySelectorAll('input[type=file]')).toHaveLength(1)
  })

  it('while reading every rendered file input is disabled', async () => {
    likesNegroniDislikesMojito()
    const { container } = renderPage()
    const u = user()
    await scanFirst(u)
    await screen.findByRole('region', { name: '오늘의 추천' })

    scan.mockReturnValueOnce(new Promise<MenuItem[]>(() => {}))
    await u.upload(screen.getByLabelText('다음 페이지 사진 선택'), photo())
    await screen.findByRole('button', { name: '메뉴 읽는 중…' })
    const inputs = container.querySelectorAll('input[type=file]')
    expect(inputs.length).toBeGreaterThan(0)
    inputs.forEach((i) => expect(i).toBeDisabled())
  })

  it('a change event on the page-add input while a scan is in flight does not scan again', async () => {
    likesNegroniDislikesMojito()
    renderPage()
    const u = user()
    await scanFirst(u)
    await screen.findByRole('region', { name: '오늘의 추천' })

    let release: (v: MenuItem[]) => void = () => {}
    scan.mockReturnValueOnce(new Promise<MenuItem[]>((r) => (release = r)))
    const input = screen.getByLabelText('다음 페이지 사진 선택')
    await u.upload(input, photo())
    await screen.findByRole('button', { name: '메뉴 읽는 중…' })
    expect(scan).toHaveBeenCalledTimes(2)

    fireEvent.change(input, { target: { files: [photo()] } })
    expect(scan).toHaveBeenCalledTimes(2)

    release([mi({ name: 'Daiquiri', kind: 'cocktail' })])
    await waitFor(() => expect(screen.queryByText('메뉴 읽는 중…')).toBeNull())
  })

  it('the first scan keeps the progress text inside the upload box', async () => {
    let release: (v: MenuItem[]) => void = () => {}
    scan.mockReturnValueOnce(new Promise<MenuItem[]>((r) => (release = r)))
    renderPage()
    await scanFirst()
    expect(await screen.findByText('메뉴 읽는 중…')).toBeInTheDocument()
    expect(screen.getByLabelText('메뉴판 사진 선택')).toBeDisabled()
    release(PAGE1)
    await screen.findByText('House Chardonnay')
  })

  it('scanMenu receives the compressed blob, never the original file', async () => {
    const compressed = new Blob(['compressed'])
    compress.mockResolvedValueOnce(compressed)
    renderPage()
    const original = photo()
    await user().upload(await screen.findByLabelText('메뉴판 사진 선택'), original)
    await screen.findByText('House Chardonnay')
    expect(compress).toHaveBeenCalledWith(original, MENU_IMAGE)
    expect(scan).toHaveBeenCalledTimes(1)
    expect(scan.mock.calls[0][0]).toBe(compressed)
    expect(scan.mock.calls[0][0]).not.toBe(original)
  })

  it('at 80 items the add button is replaced by the limit message', async () => {
    const many = (prefix: string) => Array.from({ length: 40 }, (_, n) => mi({ name: `${prefix} ${n}`, kind: 'beer' }))
    scan.mockResolvedValueOnce(many('A')).mockResolvedValueOnce(many('B'))
    renderPage()
    const u = user()
    await scanFirst(u)
    await screen.findByText('A 0')
    expect(screen.queryByText('메뉴는 한 번에 80개까지 볼 수 있어요')).toBeNull()
    await u.upload(screen.getByLabelText('다음 페이지 사진 선택'), photo())
    expect(await screen.findByText('메뉴는 한 번에 80개까지 볼 수 있어요')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '다음 페이지 추가' })).toBeNull()
    expect(screen.queryByLabelText('다음 페이지 사진 선택')).toBeNull()
    expect(screen.getByRole('button', { name: '다시 찍기' })).toBeInTheDocument()
  })

  it('a pick card shows the menu description, clamped to two lines; list rows do not', async () => {
    likesNegroniDislikesMojito()
    scan.mockResolvedValueOnce([{ ...NEGRONI, desc: '진·캄파리·스위트 베르무트' }, MOJITO])
    renderPage()
    await scanFirst()
    const picks = await screen.findByRole('region', { name: '오늘의 추천' })
    const desc = within(picks).getByText('진·캄파리·스위트 베르무트')
    expect(desc).toHaveClass('line-clamp-2')
    expect(screen.getAllByText('진·캄파리·스위트 베르무트')).toHaveLength(1)
  })

  it('on error shows the message, keeps the list, and links settings for an invalid key', async () => {
    renderPage()
    const u = user()
    await scanFirst(u)
    await screen.findByText('House Chardonnay')

    scan.mockRejectedValueOnce(new AiError('invalid_key', '키가 올바르지 않아요'))
    await u.upload(screen.getByLabelText('다음 페이지 사진 선택'), photo())
    expect(await screen.findByText(/키가 올바르지 않아요/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'AI 키 설정 열기' })).toHaveAttribute('href', '/settings/ai')
    expect(screen.getByText('House Chardonnay')).toBeInTheDocument()

    scan.mockRejectedValueOnce(new Error('boom'))
    await u.upload(screen.getByLabelText('다음 페이지 사진 선택'), photo())
    await waitFor(() => expect(screen.queryByRole('link', { name: 'AI 키 설정 열기' })).toBeNull())
    expect(screen.getByText('메뉴판을 읽지 못했어요. 글씨가 잘 보이게 다시 찍어주세요 📷')).toBeInTheDocument()
    expect(screen.queryByText('boom')).toBeNull()
    expect(screen.getByText('House Chardonnay')).toBeInTheDocument()
  })

  it('a size error from compression is shown and keeps the existing list', async () => {
    renderPage()
    const u = user()
    await scanFirst(u)
    await screen.findByText('House Chardonnay')
    compress.mockRejectedValueOnce(new PhotoError('사진은 15MB 이하만 올릴 수 있어요'))
    await u.upload(screen.getByLabelText('다음 페이지 사진 선택'), photo())
    expect(await screen.findByText('사진은 15MB 이하만 올릴 수 있어요')).toBeInTheDocument()
    expect(screen.getByText('House Chardonnay')).toBeInTheDocument()
    expect(scan).toHaveBeenCalledTimes(1)
  })

  it('a photo decode failure shows the Korean message, not the raw browser one', async () => {
    compress.mockRejectedValueOnce(new PhotoError('이 사진은 열 수 없어요. JPG나 PNG 사진으로 다시 시도해주세요'))
    renderPage()
    await scanFirst()
    expect(await screen.findByText('이 사진은 열 수 없어요. JPG나 PNG 사진으로 다시 시도해주세요')).toBeInTheDocument()
    expect(scan).not.toHaveBeenCalled()
  })

  it('a raw decode Error from compression falls back to the menu message', async () => {
    compress.mockRejectedValueOnce(new Error('The source image could not be decoded.'))
    renderPage()
    await scanFirst()
    expect(await screen.findByText('메뉴판을 읽지 못했어요. 글씨가 잘 보이게 다시 찍어주세요 📷')).toBeInTheDocument()
    expect(screen.queryByText(/could not be decoded/)).toBeNull()
  })

  it('shows the fallback message for an unknown failure', async () => {
    scan.mockRejectedValueOnce('nope')
    renderPage()
    await scanFirst()
    expect(await screen.findByText('메뉴판을 읽지 못했어요. 글씨가 잘 보이게 다시 찍어주세요 📷')).toBeInTheDocument()
  })

  it('adds a page by merging, tracks pages 2, and hides the button at four pages', async () => {
    likesNegroniDislikesMojito()
    renderPage()
    const u = user()
    await scanFirst(u)
    await screen.findByRole('region', { name: '오늘의 추천' })

    for (let p = 2; p <= 4; p++) {
      scan.mockResolvedValueOnce([NEGRONI, mi({ name: `Extra ${p}`, kind: 'beer' })])
      await u.upload(screen.getByLabelText('다음 페이지 사진 선택'), photo())
      await waitFor(() => expect(track).toHaveBeenLastCalledWith('menu_scan', { items: 3 + p - 1, picks: 1, pages: p }))
    }
    expect(screen.getByRole('region', { name: '메뉴 전체 (6)' })).toBeInTheDocument()
    expect(screen.getByText('맥주')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '다음 페이지 추가' })).toBeNull()
    expect(screen.queryByLabelText('다음 페이지 사진 선택')).toBeNull()
  })

  it('a page with nothing new shows a notice, keeps pages, and does not track', async () => {
    renderPage()
    const u = user()
    await scanFirst(u)
    await screen.findByText('House Chardonnay')
    vi.mocked(track).mockClear()

    scan.mockResolvedValueOnce([NEGRONI])
    await u.upload(screen.getByLabelText('다음 페이지 사진 선택'), photo())
    expect(await screen.findByText('이 페이지에서 메뉴를 찾지 못했어요')).toBeInTheDocument()
    expect(track).not.toHaveBeenCalled()
    // pages stayed 1: the next successful page tracks pages 2
    scan.mockResolvedValueOnce([mi({ name: 'Daiquiri', kind: 'cocktail' })])
    await u.upload(screen.getByLabelText('다음 페이지 사진 선택'), photo())
    await waitFor(() => expect(track).toHaveBeenCalledWith('menu_scan', expect.objectContaining({ pages: 2 })))
  })

  it('이걸로 기록 sends addPlace and addDrink to /cellar (DB match uses the Korean name with kind and id)', async () => {
    likesNegroniDislikesMojito()
    renderPage({ place })
    const u = user()
    await scanFirst(u)
    const picks = await screen.findByRole('region', { name: '오늘의 추천' })
    await u.click(within(picks).getByRole('button', { name: '이걸로 기록' }))
    expect(JSON.parse((await screen.findByTestId('state')).textContent ?? '')).toEqual({
      addPlace: place,
      addDrink: { kind: 'cocktail', id: 'negroni', name: '네그로니' },
    })
  })

  it('an unmatched list row sends just the name', async () => {
    renderPage({ place })
    const u = user()
    await scanFirst(u)
    const all = await screen.findByRole('region', { name: '메뉴 전체 (3)' })
    const row = within(all).getByText('House Chardonnay').closest('li') as HTMLElement
    await u.click(within(row).getByRole('button', { name: '이걸로 기록' }))
    expect(JSON.parse((await screen.findByTestId('state')).textContent ?? '')).toEqual({
      addPlace: place,
      addDrink: { name: 'House Chardonnay' },
    })
  })

  it('without a bar the state has no addPlace key', async () => {
    renderPage()
    const u = user()
    await scanFirst(u)
    const all = await screen.findByRole('region', { name: '메뉴 전체 (3)' })
    const row = within(all).getByText('House Chardonnay').closest('li') as HTMLElement
    await u.click(within(row).getByRole('button', { name: '이걸로 기록' }))
    const state = JSON.parse((await screen.findByTestId('state')).textContent ?? '')
    expect(state).toEqual({ addDrink: { name: 'House Chardonnay' } })
    expect('addPlace' in state).toBe(false)
  })

  it('shows the bar chip and links DB matches to their detail page', async () => {
    likesNegroniDislikesMojito()
    renderPage({ place })
    expect(screen.getByText(place.name)).toBeInTheDocument()
    await scanFirst()
    const picks = await screen.findByRole('region', { name: '오늘의 추천' })
    expect(within(picks).getByRole('link', { name: '상세 보기' })).toHaveAttribute('href', '/cocktail/negroni')
  })

  it('ignores a malformed state.place', async () => {
    renderPage({ place: { kakao_id: 'x', name: '이상한 바' } })
    expect(screen.queryByText('이상한 바')).toBeNull()
    const u = user()
    await scanFirst(u)
    const all = await screen.findByRole('region', { name: '메뉴 전체 (3)' })
    const row = within(all).getByText('House Chardonnay').closest('li') as HTMLElement
    await u.click(within(row).getByRole('button', { name: '이걸로 기록' }))
    expect('addPlace' in JSON.parse((await screen.findByTestId('state')).textContent ?? '')).toBe(false)
  })

  it('restores the same bar session on reopen, and 다시 찍기 clears it', async () => {
    const first = renderPage({ place })
    const u = user()
    await scanFirst(u)
    await screen.findByText('House Chardonnay')
    // 스캔 결과는 모듈 메모리에만 있다
    expect(JSON.stringify(localStorage) + JSON.stringify(sessionStorage)).not.toContain('Chardonnay')
    first.unmount()

    scan.mockClear()
    const second = renderPage({ place })
    expect(screen.getByText('House Chardonnay')).toBeInTheDocument()
    expect(scan).not.toHaveBeenCalled()
    second.unmount()

    // a different bar (or none) does not see it
    const other = renderPage()
    expect(screen.queryByText('House Chardonnay')).toBeNull()
    other.unmount()

    renderPage({ place })
    await u.click(screen.getByRole('button', { name: '다시 찍기' }))
    expect(screen.queryByText('House Chardonnay')).toBeNull()
    expect(screen.getByLabelText('메뉴판 사진 선택')).toBeEnabled()
  })

  it('after 다시 찍기 a reopen starts empty', async () => {
    const first = renderPage({ place })
    const u = user()
    await scanFirst(u)
    await screen.findByText('House Chardonnay')
    await u.click(screen.getByRole('button', { name: '다시 찍기' }))
    first.unmount()
    renderPage({ place })
    expect(screen.queryByText('House Chardonnay')).toBeNull()
  })
})
