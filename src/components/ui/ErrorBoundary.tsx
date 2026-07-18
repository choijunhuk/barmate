import { Component, type ReactNode } from 'react'
import { ErrorState } from './states'

// 렌더 예외·lazy 청크 로드 실패 시 화이트스크린 방지.
// Sentry는 DSN 설정 시에만 동적 로드 (lib/sentry.ts와 동일 정책 — 미설정 시 번들 영향 0).
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(error: Error) {
    if (import.meta.env.PROD && import.meta.env.VITE_SENTRY_DSN) {
      void import('@sentry/react')
        .then((Sentry) => Sentry.captureException(error))
        .catch(() => {})
    }
  }

  render() {
    if (this.state.error) {
      return (
        <div className="p-4">
          <ErrorState
            message="화면을 표시하지 못했어요. 새로고침해 주세요."
            onRetry={() => window.location.reload()}
          />
        </div>
      )
    }
    return this.props.children
  }
}
