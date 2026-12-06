// 페이지당 한 번만 새로고침 — controllerchange가 반복되거나 리스너가 중복돼도 루프 방지
let refreshing = false

// PWA 업데이트 감지 → 콜백. 대기 중인 새 SW가 있으면 알림.
export function watchForUpdate(onUpdate: (activate: () => void) => void): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return

  // 등록 전 컨트롤러 유무. 첫 방문이면 false.
  let hadController = !!navigator.serviceWorker.controller

  navigator.serviceWorker.register('/sw.js').then((reg) => {
    function notify(worker: ServiceWorker | null) {
      if (!worker) return
      onUpdate(() => {
        worker.postMessage('SKIP_WAITING')
      })
    }
    // 이미 대기 중인 워커
    if (reg.waiting && navigator.serviceWorker.controller) notify(reg.waiting)
    // 새 워커 설치 완료 감지
    reg.addEventListener('updatefound', () => {
      const installing = reg.installing
      installing?.addEventListener('statechange', () => {
        if (installing.state === 'installed' && navigator.serviceWorker.controller) {
          notify(installing)
        }
      })
    })
  })

  // 기존 워커가 새 워커로 교체될 때만 새로고침.
  // 첫 방문에 새 워커가 clients.claim()으로 제어권을 가져가는 건 업데이트가 아니므로 무시
  // (연령 확인·설정 화면에서 입력 중이던 내용이 날아가지 않게).
  // 컨트롤러 유무를 매번 갱신해, 첫 방문 탭에서 나중에 온 실제 업데이트는 새로고침한다.
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    const replaced = hadController
    hadController = !!navigator.serviceWorker.controller
    if (!replaced || refreshing) return
    refreshing = true
    window.location.reload()
  })
}
