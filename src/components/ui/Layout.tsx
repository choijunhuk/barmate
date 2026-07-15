import { useEffect, useState } from 'react'
import { Outlet, NavLink, Link } from 'react-router-dom'
import AgeGate from './AgeGate'
import { useThemeStore } from '../../stores/useThemeStore'
import { watchForUpdate } from '../../lib/pwa'

// 새 버전 감지 토스트 — 수락 시 새 SW 활성화 + 자동 새로고침
function UpdateToast() {
  const [activate, setActivate] = useState<(() => void) | null>(null)
  useEffect(() => {
    watchForUpdate((doActivate) => setActivate(() => doActivate))
  }, [])
  if (!activate) return null
  return (
    <div className="fixed bottom-24 left-1/2 z-50 flex w-[92%] max-w-md -translate-x-1/2 items-center justify-between gap-3 rounded-2xl bg-ink px-4 py-3 text-sm text-surface shadow-lg">
      <span>✨ 새 버전이 있어요</span>
      <button
        type="button"
        onClick={() => activate()}
        className="rounded-full bg-wine-600 px-3 py-1.5 text-xs font-bold text-white"
      >
        새로고침
      </button>
    </div>
  )
}

// 도메인 탭 (E0 승인) — 페어링·매장은 홈 위젯/상세 페이지에서 진입, 다이어리는 내 바 탭
const tabs = [
  { to: '/', label: '홈', icon: '🏠' },
  { to: '/recommend', label: '와인', icon: '🍷' },
  { to: '/cocktails', label: '칵테일', icon: '🍸' },
  { to: '/spirits', label: '스피릿', icon: '🥃' },
  { to: '/bar', label: '내 바', icon: '🧰' },
]

function ThemeToggle() {
  const { theme, toggle } = useThemeStore()
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={theme === 'dark' ? '라이트 모드로' : '다크 모드로'}
      className="grid h-9 w-9 place-items-center rounded-full text-lg text-muted transition hover:bg-surface-2"
    >
      {theme === 'dark' ? '☀️' : '🌙'}
    </button>
  )
}

export default function Layout() {
  return (
    <div className="mx-auto flex min-h-svh max-w-lg flex-col bg-surface shadow-sm">
      <AgeGate />
      <UpdateToast />
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-surface/85 px-4 py-2.5 backdrop-blur">
        <Link to="/" className="font-display text-lg font-semibold text-wine-700">
          Bar<span className="text-copper-500">Mate</span>
        </Link>
        <ThemeToggle />
      </header>
      <main className="flex-1 pb-20">
        <Outlet />
      </main>
      <nav className="fixed bottom-0 left-1/2 z-40 w-full max-w-lg -translate-x-1/2 border-t border-line bg-surface/95 backdrop-blur">
        <div className="grid grid-cols-5">
          {tabs.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              end={t.to === '/'}
              className={({ isActive }) =>
                `relative flex flex-col items-center gap-0.5 py-2 text-xs transition ${
                  isActive ? 'font-semibold text-wine-700' : 'text-faint'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span className="absolute top-0 h-0.5 w-8 rounded-full bg-wine-600" />
                  )}
                  <span className="text-lg leading-none">{t.icon}</span>
                  {t.label}
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
