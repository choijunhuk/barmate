import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./analytics', () => ({ track: vi.fn() }))

import { track } from './analytics'
import {
  HINT_SNOOZE_DAYS,
  hintSnoozed,
  initInstallPrompt,
  installMode,
  promptInstall,
  snoozeHint,
  useInstallStore,
  type BeforeInstallPromptEvent,
  type InstallEnv,
} from './install'

const UA = {
  androidChrome:
    'Mozilla/5.0 (Linux; Android 14; SM-S921N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  iphoneSafari:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  iphoneKakao:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 KAKAOTALK 10.9.0',
  androidKakao:
    'Mozilla/5.0 (Linux; Android 14; SM-S921N Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36;KAKAOTALK 2410900',
  naverApp:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 NAVER(inapp; search; 2000; 12.10.4)',
  instagram:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 350.0.0.0',
  macSafari:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
  firefox: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0',
}

const env = (over: Partial<InstallEnv>): InstallEnv => ({
  standalone: false,
  hasPrompt: false,
  userAgent: UA.androidChrome,
  platform: 'Linux armv8l',
  maxTouchPoints: 5,
  ...over,
})

function fakePrompt(outcome: 'accepted' | 'dismissed') {
  const e = new Event('beforeinstallprompt', { cancelable: true }) as BeforeInstallPromptEvent
  const prompt = vi.fn().mockResolvedValue(undefined)
  Object.assign(e, { prompt, userChoice: Promise.resolve({ outcome, platform: 'web' }) })
  return { e, prompt }
}

beforeEach(() => {
  useInstallStore.setState({ deferred: null, installed: false })
  localStorage.clear()
  vi.mocked(track).mockClear()
})

describe('installMode', () => {
  it('이미 앱으로 열려 있으면 설치 안내를 하지 않는다 (설치 이벤트가 와도)', () => {
    expect(installMode(env({ standalone: true, hasPrompt: true }))).toBe('installed')
  })

  it('브라우저가 설치를 제안하면 바로 설치 버튼', () => {
    expect(installMode(env({ hasPrompt: true }))).toBe('prompt')
  })

  it('카카오톡·네이버·인스타그램 앱 안 브라우저는 다른 브라우저로 열라고 안내', () => {
    expect(installMode(env({ userAgent: UA.iphoneKakao, platform: 'iPhone' }))).toBe('inapp')
    expect(installMode(env({ userAgent: UA.androidKakao }))).toBe('inapp')
    expect(installMode(env({ userAgent: UA.naverApp, platform: 'iPhone' }))).toBe('inapp')
    expect(installMode(env({ userAgent: UA.instagram, platform: 'iPhone' }))).toBe('inapp')
  })

  it('아이폰 Safari는 홈 화면에 추가 안내', () => {
    expect(installMode(env({ userAgent: UA.iphoneSafari, platform: 'iPhone' }))).toBe('ios')
  })

  it('데스크톱 모드 아이패드(맥처럼 보이지만 터치)도 홈 화면에 추가 안내', () => {
    expect(installMode(env({ userAgent: UA.macSafari, platform: 'MacIntel', maxTouchPoints: 5 }))).toBe('ios')
  })

  it('맥 Safari·파이어폭스·설치 제안 전 안드로이드 Chrome은 아무것도 안 보인다', () => {
    expect(installMode(env({ userAgent: UA.macSafari, platform: 'MacIntel', maxTouchPoints: 0 }))).toBe('none')
    expect(installMode(env({ userAgent: UA.firefox, platform: 'Win32', maxTouchPoints: 0 }))).toBe('none')
    expect(installMode(env({}))).toBe('none')
  })
})

describe('initInstallPrompt', () => {
  it('설치 제안 이벤트를 붙잡아 두고 브라우저 기본 배너는 막는다', () => {
    const target = new EventTarget()
    initInstallPrompt(target)
    const { e } = fakePrompt('accepted')
    target.dispatchEvent(e)
    expect(e.defaultPrevented).toBe(true)
    expect(useInstallStore.getState().deferred).toBe(e)
  })

  it('설치가 끝나면(appinstalled) 설치됨으로 바꾸고 붙잡은 이벤트를 버린다', () => {
    const target = new EventTarget()
    initInstallPrompt(target)
    target.dispatchEvent(fakePrompt('accepted').e)
    target.dispatchEvent(new Event('appinstalled'))
    expect(useInstallStore.getState()).toMatchObject({ deferred: null, installed: true })
  })
})

describe('promptInstall', () => {
  it('붙잡은 이벤트가 없으면 unavailable', async () => {
    expect(await promptInstall()).toBe('unavailable')
    expect(track).not.toHaveBeenCalled()
  })

  it('설치를 수락하면 설치됨 — 분석에는 결과만 보낸다', async () => {
    const { e, prompt } = fakePrompt('accepted')
    useInstallStore.setState({ deferred: e })
    expect(await promptInstall()).toBe('accepted')
    expect(prompt).toHaveBeenCalledOnce()
    expect(useInstallStore.getState()).toMatchObject({ deferred: null, installed: true })
    expect(track).toHaveBeenCalledWith('app_install', { outcome: 'accepted' })
  })

  it('거절하면 이벤트는 다시 못 쓰므로 버리고, 설치됨은 아니다', async () => {
    const { e } = fakePrompt('dismissed')
    useInstallStore.setState({ deferred: e })
    expect(await promptInstall()).toBe('dismissed')
    expect(useInstallStore.getState()).toMatchObject({ deferred: null, installed: false })
    expect(track).toHaveBeenCalledWith('app_install', { outcome: 'dismissed' })
  })

  it('prompt()가 실패하면(이미 쓴 이벤트 등) unavailable로 끝내고 이벤트를 버린다', async () => {
    const { e, prompt } = fakePrompt('accepted')
    prompt.mockRejectedValue(new DOMException('already used', 'InvalidStateError'))
    useInstallStore.setState({ deferred: e })
    expect(await promptInstall()).toBe('unavailable')
    expect(useInstallStore.getState().deferred).toBeNull()
  })
})

describe('안내 미루기', () => {
  const DAY = 24 * 60 * 60 * 1000

  it('처음에는 미뤄지지 않았다', () => {
    expect(hintSnoozed()).toBe(false)
  })

  it(`안내를 닫으면 ${HINT_SNOOZE_DAYS}일 동안 미룬다`, () => {
    const now = Date.UTC(2026, 11, 6)
    snoozeHint(now)
    expect(hintSnoozed(now + (HINT_SNOOZE_DAYS - 1) * DAY)).toBe(true)
    expect(hintSnoozed(now + HINT_SNOOZE_DAYS * DAY + 1)).toBe(false)
  })

  it('저장소를 못 쓰면(사생활 보호 모드 등) 미루지 않고 에러도 안 낸다', () => {
    const get = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied')
    })
    const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('denied')
    })
    expect(() => snoozeHint()).not.toThrow()
    expect(hintSnoozed()).toBe(false)
    get.mockRestore()
    set.mockRestore()
  })
})
