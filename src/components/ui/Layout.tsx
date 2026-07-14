import { Outlet, NavLink } from 'react-router-dom'
import AgeGate from './AgeGate'

// 도메인 탭 (E0 승인) — 페어링·매장은 홈 위젯/상세 페이지에서 진입, 다이어리는 내 바 탭
const tabs = [
  { to: '/', label: '홈', icon: '🏠' },
  { to: '/recommend', label: '와인', icon: '🍷' },
  { to: '/cocktails', label: '칵테일', icon: '🍸' },
  { to: '/spirits', label: '스피릿', icon: '🥃' },
  { to: '/bar', label: '내 바', icon: '🧰' },
]

export default function Layout() {
  return (
    <div className="mx-auto flex min-h-svh max-w-lg flex-col bg-white shadow-sm">
      <AgeGate />
      <main className="flex-1 pb-20">
        <Outlet />
      </main>
      <nav className="fixed bottom-0 left-1/2 z-40 w-full max-w-lg -translate-x-1/2 border-t border-gray-200 bg-white/95 backdrop-blur">
        <div className="grid grid-cols-5">
          {tabs.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              end={t.to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 py-2 text-xs ${
                  isActive ? 'font-semibold text-wine-700' : 'text-gray-400'
                }`
              }
            >
              <span className="text-lg leading-none">{t.icon}</span>
              {t.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
