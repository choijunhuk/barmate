interface CrumbLike {
  category?: string
  data?: Record<string, unknown>
}

function isKakaoHost(host: string): boolean {
  return host === 'kakao.com' || host.endsWith('.kakao.com')
}

// Kakao 검색 요청 URL의 x/y(사용자 좌표)가 breadcrumb으로 새지 않게 쿼리·해시를 지운다.
// breadcrumb을 버리지 않고 경로만 남긴다. 그 밖의 breadcrumb은 건드리지 않는다.
export function scrubKakaoBreadcrumb<T extends CrumbLike>(crumb: T): T {
  if (crumb.category !== 'xhr' && crumb.category !== 'fetch') return crumb
  const raw = crumb.data?.url
  if (typeof raw !== 'string') return crumb
  try {
    const u = new URL(raw)
    if (!isKakaoHost(u.hostname)) return crumb
    u.search = ''
    u.hash = ''
    return { ...crumb, data: { ...crumb.data, url: u.toString() } }
  } catch {
    return crumb
  }
}

// 에러 모니터링 — VITE_SENTRY_DSN 설정 시에만 활성. 동적 import로 미설정 시 번들·런타임 영향 0.
export async function initMonitoring(): Promise<void> {
  const dsn = import.meta.env.VITE_SENTRY_DSN as string | undefined
  if (!dsn || !import.meta.env.PROD) return
  try {
    const Sentry = await import('@sentry/react')
    Sentry.init({
      dsn,
      release: import.meta.env.VITE_APP_VERSION as string | undefined, // CI에서 태그 주입
      environment: import.meta.env.MODE,
      tracesSampleRate: 0.1,
      // 개인정보 최소화: 요청 본문·쿠키 미수집
      sendDefaultPii: false,
      // 기본 breadcrumb은 XHR/fetch 전체 URL을 기록한다 — Kakao 검색 URL의 좌표 제거
      beforeBreadcrumb: scrubKakaoBreadcrumb,
    })
  } catch {
    /* 모니터링 초기화 실패는 앱 동작에 영향 없음 */
  }
}
