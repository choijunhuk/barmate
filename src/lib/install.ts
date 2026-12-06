import { create } from 'zustand'
import { track } from './analytics'

// 앱 설치 안내 — 브라우저의 설치 제안(beforeinstallprompt)을 붙잡아 두었다가 버튼으로 띄우고,
// 제안이 없는 iOS·앱 안 브라우저에는 방법을 안내한다. 기기 밖으로 나가는 건 설치 결과(accepted/dismissed)뿐.

export type InstallMode = 'installed' | 'prompt' | 'inapp' | 'ios' | 'none'

export interface InstallEnv {
  standalone: boolean // 홈 화면 앱으로 열림
  hasPrompt: boolean // 붙잡아 둔 설치 제안이 있음
  userAgent: string
  platform: string
  maxTouchPoints: number
}

// Chromium 전용 이벤트 — TS DOM 타입에 없다
export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform?: string }>
}

// 앱 안 브라우저는 설치 메뉴가 없어 다른 브라우저로 열어야 한다 (한국에서 링크가 가장 많이 열리는 곳 위주)
const IN_APP = /KAKAOTALK|NAVER\(inapp|Instagram|FBAN|FBAV| Line\/|DaumApps/

function isIos(env: InstallEnv): boolean {
  if (/iPhone|iPad|iPod/.test(env.userAgent)) return true
  // iPadOS 데스크톱 모드는 맥 UA를 쓴다 — 터치 지점 수로 맥과 구분
  return env.platform === 'MacIntel' && env.maxTouchPoints > 1
}

// 지금 이 브라우저의 환경 (iOS 홈 화면 앱은 display-mode 대신 navigator.standalone으로 알려준다)
export function currentEnv(hasPrompt: boolean): InstallEnv {
  const nav = navigator as Navigator & { standalone?: boolean }
  return {
    standalone: window.matchMedia?.('(display-mode: standalone)').matches === true || nav.standalone === true,
    hasPrompt,
    userAgent: nav.userAgent,
    platform: nav.platform ?? '',
    maxTouchPoints: nav.maxTouchPoints ?? 0,
  }
}

export function installMode(env: InstallEnv): InstallMode {
  if (env.standalone) return 'installed'
  if (env.hasPrompt) return 'prompt'
  if (IN_APP.test(env.userAgent)) return 'inapp'
  if (isIos(env)) return 'ios'
  return 'none'
}

interface InstallState {
  deferred: BeforeInstallPromptEvent | null
  installed: boolean
}

export const useInstallStore = create<InstallState>(() => ({ deferred: null, installed: false }))

// 앱 시작 때 한 번 — 설치 제안은 화면이 뜨기 전에 올 수 있어 컴포넌트에서 듣으면 놓친다
export function initInstallPrompt(target: EventTarget = window): void {
  target.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault() // 브라우저 기본 배너 대신 우리 버튼으로
    useInstallStore.setState({ deferred: e as BeforeInstallPromptEvent })
  })
  target.addEventListener('appinstalled', () => {
    useInstallStore.setState({ deferred: null, installed: true })
  })
}

export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  const e = useInstallStore.getState().deferred
  if (!e) return 'unavailable'
  useInstallStore.setState({ deferred: null }) // 설치 제안은 한 번만 띄울 수 있다
  try {
    await e.prompt()
    const { outcome } = await e.userChoice
    if (outcome === 'accepted') useInstallStore.setState({ installed: true })
    track('app_install', { outcome })
    return outcome
  } catch {
    return 'unavailable'
  }
}

// iOS·앱 안 브라우저 안내는 닫으면 한동안 다시 띄우지 않는다
export const HINT_SNOOZE_DAYS = 14
const HINT_KEY = 'winemate.installHintAt'
const DAY_MS = 24 * 60 * 60 * 1000

export function snoozeHint(now = Date.now()): void {
  try {
    localStorage.setItem(HINT_KEY, String(now))
  } catch {
    /* 저장 못 하면 다음 방문에 또 보일 뿐 */
  }
}

export function hintSnoozed(now = Date.now()): boolean {
  try {
    const at = Number(localStorage.getItem(HINT_KEY))
    return at > 0 && now - at < HINT_SNOOZE_DAYS * DAY_MS
  } catch {
    return false
  }
}
