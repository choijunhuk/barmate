import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.tsx'
import { ErrorBoundary } from './components/ui/ErrorBoundary'
import { initInstallPrompt } from './lib/install'
import { initMonitoring } from './lib/sentry'

void initMonitoring() // DSN 설정 시에만 동적 로드
initInstallPrompt() // 설치 제안은 화면보다 먼저 올 수 있어 렌더 전에 듣는다

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>,
)

// PWA 서비스 워커 등록 + 업데이트 감지는 Layout의 UpdateToast에서 watchForUpdate로 처리
