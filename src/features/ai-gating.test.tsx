import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import ScanPage from './scan/ScanPage'
import ChatPage from './chat/ChatPage'
import MyBarPage from './bar/MyBarPage'
import { saveAiKey } from '../lib/ai/keyStore'
import { AiError } from '../lib/ai'
import { useWineStore } from '../stores/useWineStore'
import { useBarStore } from '../stores/useBarStore'

vi.mock('../lib/ai', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/ai')>()),
  chatWine: vi.fn(),
  scanShelf: vi.fn(),
}))
vi.mock('../lib/cellar', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/cellar')>()),
  compressImage: vi.fn(async (f: File) => f),
}))

import { chatWine, scanShelf } from '../lib/ai'

const wineInitial = useWineStore.getState()
const barInitial = useBarStore.getState()

beforeEach(() => {
  // jsdom에는 scrollIntoView가 없다 (ChatPage가 호출)
  Element.prototype.scrollIntoView = vi.fn()
  localStorage.clear()
  sessionStorage.clear()
})
afterEach(() => {
  useWineStore.setState(wineInitial, true)
  useBarStore.setState(barInitial, true)
  vi.clearAllMocks()
})

describe('AI 키 없음 안내', () => {
  it.each([
    ['/scan', ScanPage],
    ['/chat', ChatPage],
    ['/bar', MyBarPage],
  ])('키가 없으면 %s에 설정 링크', async (path, Page) => {
    render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={`${path}/*`} element={<Page />} />
        </Routes>
      </MemoryRouter>,
    )
    expect(await screen.findByRole('link', { name: 'AI 키 등록하기' })).toHaveAttribute('href', '/settings/ai')
  })
})

describe('챗', () => {
  it('데이터 로드 전엔 예시 질문 버튼 비활성', () => {
    saveAiKey({ provider: 'gemini', apiKey: 'k' }, true)
    useWineStore.setState({ loaded: false, load: async () => {} })
    render(<MemoryRouter><ChatPage /></MemoryRouter>)
    expect(screen.getByRole('button', { name: /파스타랑 마실 만한/ })).toBeDisabled()
  })

  it('쿼터 문구가 없다', async () => {
    saveAiKey({ provider: 'gemini', apiKey: 'k' }, true)
    render(<MemoryRouter><ChatPage /></MemoryRouter>)
    expect(screen.queryByText(/하루 10회/)).toBeNull()
    expect(screen.getByText('등록된 와인·칵테일 중에서만 추천해요')).toBeInTheDocument()
    // 비동기 데이터 로드가 끝난 뒤 정리 (act 경고 방지)
    await waitFor(() => expect(screen.getByRole('button', { name: /파스타랑 마실 만한/ })).toBeEnabled())
  })

  it('키 오류로 전송이 실패하면 설정 링크를 보여준다', async () => {
    saveAiKey({ provider: 'gemini', apiKey: 'k' }, true)
    vi.mocked(chatWine).mockRejectedValue(
      new AiError('invalid_key', '키가 올바르지 않아요. 설정에서 확인해주세요'),
    )
    render(<MemoryRouter><ChatPage /></MemoryRouter>)
    const example = screen.getByRole('button', { name: /파스타랑 마실 만한/ })
    await waitFor(() => expect(example).toBeEnabled())
    await userEvent.click(example)
    expect(await screen.findByText('키가 올바르지 않아요. 설정에서 확인해주세요')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'AI 키 설정 열기' })).toHaveAttribute('href', '/settings/ai')
  })
})

describe('스캔', () => {
  it('쿼터 문구가 없다', () => {
    saveAiKey({ provider: 'gemini', apiKey: 'k' }, true)
    render(<MemoryRouter><ScanPage /></MemoryRouter>)
    expect(screen.queryByText(/하루 5회/)).toBeNull()
  })
})

describe('선반 스캔', () => {
  it('등록(saveChecked) 실패 메시지를 보여준다', async () => {
    saveAiKey({ provider: 'gemini', apiKey: 'k' }, true)
    vi.mocked(scanShelf).mockResolvedValue({
      candidates: [
        { detected_name: '진', confidence: 'high', matched_ingredient_id: 'gin', matched_name: '진' },
      ],
    } as Awaited<ReturnType<typeof scanShelf>>)
    useBarStore.setState({
      addItem: async () => {
        throw new Error('로그인이 필요해요')
      },
    })
    const { container } = render(
      <MemoryRouter initialEntries={['/bar']}>
        <Routes>
          <Route path="/bar/*" element={<MyBarPage />} />
        </Routes>
      </MemoryRouter>,
    )
    await screen.findByText('📷 선반 사진으로 한 번에 등록')
    const input = container.querySelector('input[type="file"]') as HTMLInputElement
    await userEvent.upload(input, new File(['x'], 'shelf.jpg', { type: 'image/jpeg' }))
    await userEvent.click(await screen.findByRole('button', { name: '1개 등록' }))
    expect(await screen.findByText('로그인이 필요해요')).toBeInTheDocument()
  })
})
