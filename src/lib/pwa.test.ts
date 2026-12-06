import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// navigator.serviceWorker 대역 — controller 교체와 controllerchange 이벤트를 테스트가 직접 일으킨다.
class FakeRegistration extends EventTarget {
  waiting: ServiceWorker | null = null
  installing: ServiceWorker | null = null
}

class FakeContainer extends EventTarget {
  controller: ServiceWorker | null
  register = vi.fn(() => Promise.resolve(new FakeRegistration()))
  constructor(controller: ServiceWorker | null) {
    super()
    this.controller = controller
  }
  // 새 워커가 페이지 제어권을 가져감 (clients.claim 또는 skipWaiting 후 활성화)
  takeControl() {
    this.controller = {} as ServiceWorker
    this.dispatchEvent(new Event('controllerchange'))
  }
}

const reload = vi.fn()

async function start(container: FakeContainer) {
  vi.stubGlobal('navigator', { serviceWorker: container })
  // 모듈 상태(refreshing)를 테스트마다 초기화
  vi.resetModules()
  const { watchForUpdate } = await import('./pwa')
  watchForUpdate(() => {})
  await Promise.resolve() // register().then 처리
}

describe('watchForUpdate — controllerchange 새로고침', () => {
  beforeEach(() => {
    vi.stubEnv('PROD', true)
    vi.stubGlobal('location', { reload })
    reload.mockClear()
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('첫 방문: 컨트롤러 없이 등록된 워커가 claim으로 제어권을 가져가도 새로고침하지 않는다', async () => {
    const sw = new FakeContainer(null)
    await start(sw)
    expect(sw.register).toHaveBeenCalledWith('/sw.js')

    sw.takeControl()

    expect(reload).not.toHaveBeenCalled()
  })

  it('업데이트: 기존 컨트롤러가 새 워커로 교체되면 정확히 한 번 새로고침한다', async () => {
    const sw = new FakeContainer({} as ServiceWorker)
    await start(sw)

    sw.takeControl()
    sw.takeControl() // 이벤트가 또 와도 루프 없이 한 번만

    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('첫 방문 claim 이후 같은 탭에서 실제 업데이트가 오면 그때는 새로고침한다', async () => {
    const sw = new FakeContainer(null)
    await start(sw)

    sw.takeControl() // 첫 설치 claim — 무시
    expect(reload).not.toHaveBeenCalled()

    sw.takeControl() // 사용자가 "새로고침" 수락 → 새 워커가 기존 워커를 교체
    expect(reload).toHaveBeenCalledTimes(1)
  })
})
