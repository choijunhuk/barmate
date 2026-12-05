import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import AiKeySettingsPage from './AiKeySettingsPage'
import { testAiKey, AiError } from '../../lib/ai'
import { loadAiKey, saveAiKey } from '../../lib/ai/keyStore'

vi.mock('../../lib/ai', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/ai')>()),
  testAiKey: vi.fn(),
}))

const GEMINI_NOTICE =
  '무료 Gemini 키로 보낸 사진·질문은 Google이 서비스 개선에 쓸 수 있고 사람이 검토할 수도 있어요. 민감한 정보는 보내지 마세요.'

function renderPage() {
  return render(
    <MemoryRouter>
      <AiKeySettingsPage />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  vi.mocked(testAiKey).mockReset()
})

describe('AiKeySettingsPage', () => {
  const user = userEvent.setup()

  it('연결 테스트 성공 전엔 저장 불가, 성공 후 trim된 키 저장', async () => {
    vi.mocked(testAiKey).mockResolvedValue()
    renderPage()
    await user.type(screen.getByLabelText('API 키'), '  AIza-abc-1234  ')
    expect(screen.getByRole('button', { name: '저장' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: '연결 테스트' }))
    expect(await screen.findByText('✅ 연결됨')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '저장' }))
    expect(loadAiKey()).toEqual({ provider: 'gemini', apiKey: 'AIza-abc-1234' })
    expect(screen.getByText('••••1234')).toBeInTheDocument()
  })

  it('연결 테스트 실패 시 문구 표시, 저장 불가', async () => {
    vi.mocked(testAiKey).mockRejectedValue(
      new AiError('invalid_key', '키가 올바르지 않아요. 설정에서 확인해주세요'),
    )
    renderPage()
    await user.type(screen.getByLabelText('API 키'), 'bad')
    await user.click(screen.getByRole('button', { name: '연결 테스트' }))
    expect(
      await screen.findByText('키가 올바르지 않아요. 설정에서 확인해주세요'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '저장' })).toBeDisabled()
  })

  it('키 삭제', async () => {
    saveAiKey({ provider: 'claude', apiKey: 'sk-ant-9999' }, true)
    renderPage()
    await user.click(screen.getByRole('button', { name: '키 삭제' }))
    expect(loadAiKey()).toBeNull()
  })

  it('키 저장 위치 안내가 보인다', () => {
    renderPage()
    expect(screen.getByText(/키는 이 기기에만 저장돼요/)).toBeInTheDocument()
  })

  it('전송 안내와 키 발급 방법·외부 링크가 보인다', () => {
    renderPage()
    expect(
      screen.getByText('사진·질문은 선택한 AI 회사로 직접 전송돼요'),
    ).toBeInTheDocument()
    expect(screen.getByText(/API 키 만들기/)).toBeInTheDocument()
    const link = screen.getByRole('link', { name: /키 발급 페이지/ })
    expect(link).toHaveAttribute('href', 'https://aistudio.google.com/apikey')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noreferrer')
  })

  it('테스트 진행 중 키를 바꾸면 늦게 온 결과는 무시하고 저장 불가', async () => {
    let resolve!: () => void
    vi.mocked(testAiKey).mockReturnValue(new Promise<void>((r) => (resolve = r)))
    renderPage()
    const input = screen.getByLabelText('API 키')
    await user.type(input, 'key-one')
    await user.click(screen.getByRole('button', { name: '연결 테스트' }))
    await user.type(input, 'X')
    resolve()
    await Promise.resolve()
    await new Promise((r) => setTimeout(r, 0))
    expect(screen.queryByText('✅ 연결됨')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '저장' })).toBeDisabled()
  })

  it('Gemini 선택일 때만 무료 키 약관 안내가 보인다', async () => {
    renderPage()
    expect(screen.getByText(GEMINI_NOTICE)).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('AI 제공사'), 'claude')
    expect(screen.queryByText(GEMINI_NOTICE)).not.toBeInTheDocument()
  })

  it('제공사를 바꾸면 테스트 상태가 초기화된다', async () => {
    vi.mocked(testAiKey).mockResolvedValue()
    renderPage()
    await user.type(screen.getByLabelText('API 키'), 'abcd-1234')
    await user.click(screen.getByRole('button', { name: '연결 테스트' }))
    expect(await screen.findByText('✅ 연결됨')).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('AI 제공사'), 'claude')
    expect(screen.queryByText('✅ 연결됨')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '저장' })).toBeDisabled()
  })
})
