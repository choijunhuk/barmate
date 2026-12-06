import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../lib/analytics', () => ({ track: vi.fn() }))

import { track } from '../../lib/analytics'
import { hintSnoozed, snoozeHint, useInstallStore, type BeforeInstallPromptEvent } from '../../lib/install'
import InstallButton from './InstallButton'

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'
const KAKAO =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 KAKAOTALK 10.9.0'

function fakePrompt(outcome: 'accepted' | 'dismissed') {
  const e = new Event('beforeinstallprompt', { cancelable: true }) as BeforeInstallPromptEvent
  const prompt = vi.fn().mockResolvedValue(undefined)
  Object.assign(e, { prompt, userChoice: Promise.resolve({ outcome, platform: 'web' }) })
  return { e, prompt }
}

const asUserAgent = (ua: string) => vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(ua)
const installButton = () => screen.queryByRole('button', { name: '앱 설치' })

beforeEach(() => {
  useInstallStore.setState({ deferred: null, installed: false })
  localStorage.clear()
  vi.mocked(track).mockClear()
})

afterEach(() => {
  vi.restoreAllMocks()
  Reflect.deleteProperty(window, 'matchMedia')
})

describe('InstallButton', () => {
  it('설치 제안이 없는 일반 브라우저에서는 보이지 않는다', () => {
    render(<InstallButton />)
    expect(installButton()).toBeNull()
  })

  it('설치 제안이 나중에 와도 버튼이 나타나고, 누르면 브라우저 설치 창을 띄운다', async () => {
    render(<InstallButton />)
    const { e, prompt } = fakePrompt('accepted')
    act(() => useInstallStore.setState({ deferred: e }))

    await userEvent.click(screen.getByRole('button', { name: '앱 설치' }))

    expect(prompt).toHaveBeenCalledOnce()
    await waitFor(() => expect(installButton()).toBeNull()) // 설치 수락 → 사라짐
  })

  it('이미 홈 화면 앱으로 열려 있으면 설치 제안이 있어도 보이지 않는다', () => {
    window.matchMedia = vi.fn().mockReturnValue({ matches: true }) as unknown as typeof window.matchMedia
    useInstallStore.setState({ deferred: fakePrompt('accepted').e })
    render(<InstallButton />)
    expect(installButton()).toBeNull()
  })

  it('아이폰에서는 홈 화면에 추가 방법을 안내하고, 확인하면 한동안 숨긴다', async () => {
    asUserAgent(IPHONE)
    render(<InstallButton />)

    await userEvent.click(screen.getByRole('button', { name: '앱 설치' }))
    const dialog = screen.getByRole('dialog', { name: '홈 화면에 BarMate 추가' })
    expect(dialog).toHaveTextContent('공유')
    expect(dialog).toHaveTextContent('홈 화면에 추가')
    expect(track).toHaveBeenCalledWith('app_install', { outcome: 'guide', mode: 'ios' })

    await userEvent.click(screen.getByRole('button', { name: '확인' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(installButton()).toBeNull()
    expect(hintSnoozed()).toBe(true)
  })

  it('카카오톡 안 브라우저에서는 다른 브라우저로 열라고 안내한다', async () => {
    asUserAgent(KAKAO)
    render(<InstallButton />)

    await userEvent.click(screen.getByRole('button', { name: '앱 설치' }))
    expect(screen.getByRole('dialog', { name: '다른 브라우저에서 열어 주세요' })).toHaveTextContent(
      '다른 브라우저로 열기',
    )
  })

  it('안내는 Esc로도 닫히고, 닫으면 미뤄진다', async () => {
    asUserAgent(IPHONE)
    render(<InstallButton />)

    await userEvent.click(screen.getByRole('button', { name: '앱 설치' }))
    expect(screen.getByRole('button', { name: '확인' })).toHaveFocus()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(hintSnoozed()).toBe(true)
  })

  it('안내를 최근에 닫았으면 아이폰에서도 보이지 않는다', () => {
    asUserAgent(IPHONE)
    snoozeHint()
    render(<InstallButton />)
    expect(installButton()).toBeNull()
  })
})
