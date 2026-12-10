import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import ChatPage from './ChatPage'
import { saveAiKey } from '../../lib/ai/keyStore'
import { useWineStore } from '../../stores/useWineStore'
import { useBarStore } from '../../stores/useBarStore'

const wineInitial = useWineStore.getState()
const barInitial = useBarStore.getState()
const noop = async () => {}

function renderPage() {
  return render(
    <MemoryRouter>
      <ChatPage />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn()
  localStorage.clear()
  sessionStorage.clear()
  saveAiKey({ provider: 'gemini', apiKey: 'k' }, true)
})
afterEach(() => {
  cleanup()
  useWineStore.setState(wineInitial, true)
  useBarStore.setState(barInitial, true)
  vi.clearAllMocks()
})

describe('ChatPage 데이터 로드 상태', () => {
  it('와인 로드 실패 → ErrorState, 다시 시도는 스토어 retry 호출', async () => {
    const retry = vi.fn(async () => {})
    useWineStore.setState({ loaded: false, error: 'x', load: noop, retry })
    useBarStore.setState({ loaded: true, load: noop })
    renderPage()
    expect(screen.getByText('x')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '다시 시도' }))
    expect(retry).toHaveBeenCalledTimes(1)
  })

  it('홈바 로드 실패 → 챗은 동작하고 안내와 재시도 버튼이 보인다', async () => {
    const retry = vi.fn(async () => {})
    useWineStore.setState({ loaded: true, load: noop })
    useBarStore.setState({ loaded: false, error: 'x', load: noop, retry })
    renderPage()
    expect(screen.getByRole('button', { name: /파스타랑 마실 만한/ })).toBeEnabled()
    await userEvent.type(screen.getByPlaceholderText(/상황을 말해주세요/), '안녕')
    expect(screen.getByRole('button', { name: '보내기' })).toBeEnabled()
    expect(screen.getByText('홈바 정보를 불러오지 못해 칵테일 추천은 빠져요')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '홈바 다시 불러오기' }))
    expect(retry).toHaveBeenCalledTimes(1)
  })

  it('로딩 중엔 불러오는 중 안내가 보인다', () => {
    useWineStore.setState({ loaded: false, error: null, load: noop })
    useBarStore.setState({ loaded: false, error: null, load: noop })
    renderPage()
    expect(screen.getByText('불러오는 중…')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /파스타랑 마실 만한/ })).toBeDisabled()
  })
})
