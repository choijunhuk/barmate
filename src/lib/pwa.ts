// PWA 업데이트 감지 → 콜백. 대기 중인 새 SW가 있으면 알림.
export function watchForUpdate(onUpdate: (activate: () => void) => void): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return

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

  // 새 워커 활성화되면 새로고침 (한 번만)
  let reloaded = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloaded) return
    reloaded = true
    window.location.reload()
  })
}
