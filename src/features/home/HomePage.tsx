import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useProfileStore } from '../../stores/useProfileStore'
import { QUICK_FOODS } from '../pairing/PairingPage'

const QUICK_EMOJI: Record<string, string> = {
  치킨: '🍗',
  피자: '🍕',
  족발: '🐷',
  마라탕: '🌶️',
}

export default function HomePage() {
  const { profile, load } = useProfileStore()

  useEffect(() => {
    void load()
  }, [load])

  return (
    <div className="p-4">
      <header className="px-1 pt-2">
        <h1 className="text-2xl font-bold text-wine-800">🍷 WineMate</h1>
        <p className="mt-1 text-sm text-gray-500">오늘 뭐 마시지? 5분 안에 해결.</p>
      </header>

      {!profile?.onboarding_completed && (
        <Link
          to="/onboarding"
          className="mt-4 block rounded-3xl bg-gradient-to-br from-wine-600 to-wine-800 p-5 text-white"
        >
          <p className="text-lg font-bold">내 취향 찾기 🎯</p>
          <p className="mt-1 text-sm text-wine-100">
            6개 질문, 30초. 취향에 딱 맞는 와인을 골라드려요
          </p>
        </Link>
      )}

      <section className="mt-5">
        <h2 className="px-1 text-sm font-bold text-gray-700">🛵 배달음식엔 이 와인</h2>
        <div className="mt-2 grid grid-cols-4 gap-2">
          {QUICK_FOODS.map((f) => (
            <Link
              key={f}
              to={`/pairing?q=${encodeURIComponent(f)}`}
              className="flex flex-col items-center gap-1 rounded-2xl bg-white py-3 shadow-sm"
            >
              <span className="text-2xl">{QUICK_EMOJI[f]}</span>
              <span className="text-xs font-medium">{f}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-5 grid grid-cols-2 gap-3">
        <Link to="/recommend" className="rounded-2xl bg-white p-4 shadow-sm">
          <span className="text-2xl">🍷</span>
          <p className="mt-1 font-semibold">맞춤 추천</p>
          <p className="text-xs text-gray-400">예산별 가성비 와인</p>
        </Link>
        <Link to="/party" className="rounded-2xl bg-white p-4 shadow-sm">
          <span className="text-2xl">🎉</span>
          <p className="mt-1 font-semibold">홈파티 모드</p>
          <p className="text-xs text-gray-400">인원·메뉴·예산으로 코스</p>
        </Link>
        <Link to="/gift" className="rounded-2xl bg-white p-4 shadow-sm">
          <span className="text-2xl">🎁</span>
          <p className="mt-1 font-semibold">선물 고르기</p>
          <p className="text-xs text-gray-400">실패 없는 안전 추천</p>
        </Link>
        <Link to="/guide" className="rounded-2xl bg-white p-4 shadow-sm">
          <span className="text-2xl">📖</span>
          <p className="mt-1 font-semibold">와인 입문</p>
          <p className="text-xs text-gray-400">용어사전 · 로드맵</p>
        </Link>
      </section>

      <section className="mt-5 grid grid-cols-2 gap-3">
        <Link to="/scan" className="rounded-2xl border border-dashed border-wine-300 p-4">
          <span className="text-2xl">📷</span>
          <p className="mt-1 text-sm font-semibold">라벨 스캔</p>
        </Link>
        <Link to="/chat" className="rounded-2xl border border-dashed border-wine-300 p-4">
          <span className="text-2xl">💬</span>
          <p className="mt-1 text-sm font-semibold">AI 소믈리에</p>
        </Link>
      </section>

      <p className="mt-6 text-center text-[11px] leading-relaxed text-gray-400">
        주류는 온라인 결제 후 매장 픽업만 가능합니다.
        <br />
        시세는 참고용이며 매장별로 다를 수 있어요.
      </p>
    </div>
  )
}
