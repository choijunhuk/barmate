import { Outlet, NavLink } from 'react-router-dom'
import AgeGate from './AgeGate'

const tabs = [
  { to: '/', label: '홈', icon: '🏠' },
  { to: '/recommend', label: '추천', icon: '🍷' },
  { to: '/pairing', label: '페어링', icon: '🍽️' },
  { to: '/stores', label: '매장', icon: '📍' },
  { to: '/cellar', label: '셀러', icon: '📔' },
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
