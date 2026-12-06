import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import AisleScanPage from './AisleScanPage'
import { clearAisleSession } from './aisleSession'
import { AiError, aiAvailable, scanAisle } from '../../lib/ai'
import type { AisleItem } from '../../lib/ai/aisle'
import { MENU_IMAGE } from '../../lib/ai/menu'
import { compressImage } from '../../lib/cellar'
import { track } from '../../lib/analytics'
import { SEEN_KEY, localDate } from '../../lib/aisle/seenPrices'
import { useBarStore } from '../../stores/useBarStore'
import { useWineStore } from '../../stores/useWineStore'
import { useProfileStore } from '../../stores/useProfileStore'
import spiritsSeed from '../../data/seed/spirits.json'
import type { CellarEntry, Spirit } from '../../types'

vi.mock('../../lib/ai', async () => {
  const actual = await vi.importActual<typeof import('../../lib/ai')>('../../lib/ai')
  return { ...actual, aiAvailable: vi.fn(), scanAisle: vi.fn() }
})
vi.mock('../../lib/cellar', async () => {
  const actual = await vi.importActual<typeof import('../../lib/cellar')>('../../lib/cellar')
  return { ...actual, compressImage: vi.fn() }
})
vi.mock('../../lib/analytics', () => ({ track: vi.fn() }))

const available = vi.mocked(aiAvailable)
const scan = vi.mocked(scanAisle)
const compress = vi.mocked(compressImage)

const ai = (name: string, price: number | null, extra: Partial<AisleItem> = {}): AisleItem => ({
  name,
  name_ko: null,
  kind: 'spirit',
  price_krw: price,
  volume_ml: null,
  ...extra,
})

// 시드 시세: 와인나라 28,100 · 롯데마트 27,300 · 데일리샷 29,400 · 이마트 29,300 · 코스트코 26,500
const JW_1L = ai('Johnnie Walker Red Label', 36900, { volume_ml: 1000 })
const CASS = ai('Cass Fresh', 2500, { kind: 'beer' })

const photo = () => new File(['x'], 'shelf.jpg', { type: 'image/jpeg' })

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/aisle-scan']}>
      <Routes>
        <Route path="/aisle-scan" element={<AisleScanPage />} />
        <Route path="/settings/ai" element={<p>ai-settings</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

async function shoot(u = userEvent.setup()) {
  await u.upload(await screen.findByLabelText('진열대 사진 선택'), photo())
}

const chip = (name: string) => screen.getByRole('button', { name })

beforeEach(() => {
  localStorage.clear()
  clearAisleSession()
  vi.clearAllMocks()
  available.mockReturnValue(true)
  compress.mockResolvedValue(new Blob(['c']))
  scan.mockResolvedValue([JW_1L, CASS])
  useBarStore.setState({ spirits: spiritsSeed as Spirit[], cocktails: [], loaded: true, error: null })
  useWineStore.setState({ wines: [], loaded: true, error: null })
  useProfileStore.setState({ profile: null, loaded: true, error: null })
})

describe('AisleScanPage', () => {
  it('키가 없으면 등록 안내만 보여준다', () => {
    available.mockReturnValue(false)
    renderPage()
    expect(screen.getByRole('heading', { name: '매대 스캔' })).toBeInTheDocument()
    expect(screen.getByText('AI 키를 등록하면 마트 진열대를 찍어 가격을 비교하고 살 만한 술을 골라드려요')).toBeInTheDocument()
    expect(screen.queryByLabelText('진열대 사진 선택')).toBeNull()
  })

  it('코스트코에서 찍으면 환산가로 비교해 살 만한 술과 배지를 보여준다', async () => {
    const u = userEvent.setup()
    renderPage()
    expect(screen.getByText('진열대 사진만 AI 회사로 보내고, 내 기록은 보내지 않아요')).toBeInTheDocument()
    await u.click(chip('코스트코'))
    expect(chip('코스트코')).toHaveAttribute('aria-pressed', 'true')
    const file = photo()
    await u.upload(screen.getByLabelText('진열대 사진 선택'), file)

    const picks = await screen.findByRole('region', { name: '살 만한 술' })
    expect(compress).toHaveBeenCalledWith(file, MENU_IMAGE)
    expect(within(picks).getByText('조니워커 레드 레이블')).toBeInTheDocument()
    expect(within(picks).getByText('36,900원')).toBeInTheDocument()
    expect(await within(picks).findByText(/롯데마트보다 5% 싸요/)).toBeInTheDocument()
    expect(within(picks).getByText(/700ml 환산 25,830원/)).toBeInTheDocument()
    expect(within(picks).getByRole('link', { name: '상세 보기' })).toHaveAttribute('href', '/spirit/johnnie-walker-red')
    // 취향 정보가 없으면 가격으로만 고르고 안내한다
    expect(screen.getByText(/취향 테스트를 하면 취향도 같이 봐요/)).toBeInTheDocument()

    const all = screen.getByRole('region', { name: '매대 전체 (2)' })
    expect(within(all).getByText('위스키·스피릿')).toBeInTheDocument()
    expect(within(all).getByText('그 밖의 술')).toBeInTheDocument()
    expect(within(all).getByText('Cass Fresh')).toBeInTheDocument()
    expect(within(all).getByText('시세 없음')).toBeInTheDocument()
    expect(screen.getByText(/시세는 참고용이며 매장별로 다를 수 있어요/)).toBeInTheDocument()
    expect(screen.getByText('주류는 온라인 결제 후 매장 픽업(스마트오더)만 가능해요')).toBeInTheDocument()
  })

  it('매장을 바꾸면 그 채널을 빼고 다시 비교한다', async () => {
    const u = userEvent.setup()
    renderPage()
    await u.click(chip('코스트코'))
    await shoot(u)
    const picks = await screen.findByRole('region', { name: '살 만한 술' })
    await within(picks).findByText(/롯데마트보다 5% 싸요/)

    await u.click(chip('롯데마트'))
    expect(await within(picks).findByText(/코스트코보다 3% 싸요/)).toBeInTheDocument()
  })

  it('다른 곳이 더 싼 술은 펼쳐서 채널별 시세와 픽업 매장 찾기를 보여준다', async () => {
    scan.mockResolvedValue([ai('Johnnie Walker Red Label', 32000)])
    const u = userEvent.setup()
    renderPage()
    await u.click(chip('GS25'))
    await shoot(u)
    const all = await screen.findByRole('region', { name: '매대 전체 (1)' })
    await u.click(await within(all).findByText('코스트코가 17% 더 싸요'))
    expect(within(all).getByText('와인나라')).toBeInTheDocument()
    expect(within(all).getByText('26,500원')).toBeInTheDocument()
    expect(within(all).getByText('용량이 다르면 비교가 맞지 않을 수 있어요')).toBeInTheDocument()
    expect(within(all).getByRole('link', { name: '픽업 매장 찾기' })).toHaveAttribute('href', '/stores?spirit=johnnie-walker-red')
  })

  it('매장을 골랐을 때만 찍은 가격을 기억하고, 지울 수 있다', async () => {
    const u = userEvent.setup()
    const { unmount } = renderPage()
    await shoot(u)
    await screen.findByRole('region', { name: '살 만한 술' })
    expect(localStorage.getItem(SEEN_KEY)).toBeNull()
    expect(screen.getByText('매장을 고르면 찍은 가격을 이 기기에 기억해 다음 비교에 써요')).toBeInTheDocument()
    unmount()
    clearAisleSession()

    renderPage()
    await u.click(chip('이마트 트레이더스'))
    await shoot(u)
    await screen.findByText('찍은 가격 1개를 이 기기에 기억해 다음 비교에 써요')
    expect(JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]')).toEqual([
      {
        kind: 'spirit',
        id: 'johnnie-walker-red',
        channel: 'traders',
        price_krw: 36900,
        volume_ml: 1000,
        seen_at: localDate(new Date()),
      },
    ])
    await u.click(screen.getByRole('button', { name: '기억한 가격 지우기' }))
    expect(localStorage.getItem(SEEN_KEY)).toBeNull()
  })

  it('다시 찍기 후 새 스캔은 방금 다른 매장에서 기억한 가격과도 비교한다', async () => {
    // 코스트코에서 24,000원에 봄 (기록 최저 26,500보다 쌈)
    scan.mockResolvedValue([ai('Johnnie Walker Red Label', 24000)])
    const u = userEvent.setup()
    renderPage()
    await u.click(chip('코스트코'))
    await shoot(u)
    await screen.findByText('찍은 가격 1개를 이 기기에 기억해 다음 비교에 써요')

    // 같은 화면에서 다시 찍기 → 트레이더스에서 27,000원
    await u.click(screen.getByRole('button', { name: '다시 찍기' }))
    await u.click(chip('이마트 트레이더스'))
    scan.mockResolvedValue([ai('Johnnie Walker Red Label', 27000)])
    await shoot(u)
    const all = await screen.findByRole('region', { name: '매대 전체 (1)' })
    // 기록 시세(코스트코 26,500)가 아니라 방금 본 24,000과 비교한다
    expect(await within(all).findByText('코스트코가 11% 더 싸요')).toBeInTheDocument()
  })

  it('전에 기억한 가격이 비교에 "내가 본 가격"으로 들어간다', async () => {
    localStorage.setItem(
      SEEN_KEY,
      JSON.stringify([
        { kind: 'spirit', id: 'johnnie-walker-red', channel: 'traders', price_krw: 24000, volume_ml: null, seen_at: localDate(new Date()) },
      ]),
    )
    const u = userEvent.setup()
    renderPage()
    await u.click(chip('코스트코'))
    await shoot(u)
    const all = await screen.findByRole('region', { name: '매대 전체 (2)' })
    await u.click(await within(all).findByText('이마트 트레이더스가 7% 더 싸요'))
    expect(within(all).getByText(/내가 본 가격/)).toBeInTheDocument()
  })

  it('취향 기록이 있으면 좋아할 것 같아요 배지와 취향 이유를 보여준다', async () => {
    const entry: CellarEntry = {
      id: 'e1',
      user_id: 'u',
      wine_id: null,
      spirit_id: 'johnnie-walker-red',
      custom_wine_name: null,
      rating: 5,
      one_liner: '',
      photo_url: null,
      drank_at: '2026-07-01',
      opened_at: null,
      tags: [],
    }
    localStorage.setItem('winemate.cellar', JSON.stringify([entry]))
    renderPage()
    await shoot()
    const picks = await screen.findByRole('region', { name: '살 만한 술' })
    expect(await within(picks).findByText(/전에 ★5 줬어요/)).toBeInTheDocument()
    const all = screen.getByRole('region', { name: '매대 전체 (2)' })
    expect(within(all).getByText('좋아할 것 같아요')).toBeInTheDocument()
  })

  it('숫자만 기록한다', async () => {
    const u = userEvent.setup()
    renderPage()
    await u.click(chip('코스트코'))
    await shoot(u)
    await screen.findByRole('region', { name: '살 만한 술' })
    await waitFor(() =>
      expect(track).toHaveBeenCalledWith('aisle_scan', { items: 2, matched: 1, priced: 2, picks: 1, shots: 1 }),
    )
    expect(track).toHaveBeenCalledTimes(1)
  })

  it('술을 하나도 못 읽으면 다시 찍기 안내', async () => {
    scan.mockResolvedValue([])
    renderPage()
    await shoot()
    expect(
      await screen.findByText('술 상품을 찾지 못했어요. 가격표와 라벨이 보이게 가까이에서 다시 찍어보세요'),
    ).toBeInTheDocument()
    expect(track).not.toHaveBeenCalled()
  })

  it('가격을 하나도 못 읽으면 목록은 보이고 가격표 안내', async () => {
    scan.mockResolvedValue([ai('Johnnie Walker Red Label', null)])
    renderPage()
    await shoot()
    expect(
      await screen.findByText('가격표를 못 읽었어요. 가격표가 화면에 들어오게 찍으면 비교해 드려요'),
    ).toBeInTheDocument()
    const all = screen.getByRole('region', { name: '매대 전체 (1)' })
    expect(within(all).getByText('가격표를 못 읽었어요')).toBeInTheDocument()
  })

  it('AI 오류는 사용자 문구와 (키 문제면) 설정 링크', async () => {
    scan.mockRejectedValue(new AiError('invalid_key', 'AI 키가 올바르지 않아요'))
    renderPage()
    await shoot()
    expect(await screen.findByText('AI 키가 올바르지 않아요')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'AI 키 설정 열기' })).toHaveAttribute('href', '/settings/ai')
  })

  it('옆 칸을 더 찍으면 합치고, 새 상품이 없으면 알려준다', async () => {
    const u = userEvent.setup()
    renderPage()
    await shoot(u)
    await screen.findByRole('region', { name: '매대 전체 (2)' })

    scan.mockResolvedValue([ai('The Glenlivet 12', 62000)])
    await u.click(screen.getByRole('button', { name: /옆 칸 더 찍기/ }))
    await u.upload(screen.getByLabelText('옆 칸 사진 선택'), photo())
    expect(await screen.findByRole('region', { name: '매대 전체 (3)' })).toBeInTheDocument()

    scan.mockResolvedValue([JW_1L])
    await u.click(screen.getByRole('button', { name: /옆 칸 더 찍기/ }))
    await u.upload(screen.getByLabelText('옆 칸 사진 선택'), photo())
    expect(await screen.findByText('이 사진에서 새 상품을 찾지 못했어요')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: '매대 전체 (3)' })).toBeInTheDocument()
  })
})
