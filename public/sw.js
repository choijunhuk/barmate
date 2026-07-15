// BarMate 서비스 워커 — 앱 셸 + 정적 에셋 캐시, 오프라인 시 마지막 화면(추천 포함) 제공
// 시드 데이터는 JS 번들에 포함되므로 에셋 캐시만으로 오프라인 추천이 동작한다.
const CACHE = 'barmate-v2'
const APP_SHELL = ['/', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png']

self.addEventListener('install', (e) => {
  // 즉시 skipWaiting 하지 않음 — 클라이언트가 업데이트 프롬프트를 띄운 뒤 사용자가 수락하면 적용
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(APP_SHELL)))
})

// 클라이언트가 "새로고침" 수락 시 대기 중인 새 워커를 활성화
self.addEventListener('message', (e) => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting()
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (e) => {
  const { request } = e
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== location.origin) return // 외부(카카오 SDK, Supabase)는 캐시하지 않음

  // 내비게이션: 네트워크 우선, 실패 시 캐시된 앱 셸 (오프라인 진입)
  if (request.mode === 'navigate') {
    e.respondWith(
      fetch(request)
        .then((res) => {
          const copy = res.clone()
          caches.open(CACHE).then((c) => c.put('/', copy))
          return res
        })
        .catch(() => caches.match('/')),
    )
    return
  }

  // 정적 에셋: 캐시 우선 + 백그라운드 갱신
  e.respondWith(
    caches.match(request).then((cached) => {
      const fetched = fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone()
            caches.open(CACHE).then((c) => c.put(request, copy))
          }
          return res
        })
        .catch(() => cached)
      return cached ?? fetched
    }),
  )
})

// 웹 푸시 (가격 알림)
self.addEventListener('push', (e) => {
  if (!e.data) return
  const { title, body, url } = e.data.json()
  e.waitUntil(
    self.registration.showNotification(title ?? 'WineMate', {
      body,
      icon: '/icon-192.png',
      data: { url },
    }),
  )
})

self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  e.waitUntil(self.clients.openWindow(e.notification.data?.url ?? '/'))
})
