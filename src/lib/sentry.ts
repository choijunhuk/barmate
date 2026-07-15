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
    })
  } catch {
    /* 모니터링 초기화 실패는 앱 동작에 영향 없음 */
  }
}
