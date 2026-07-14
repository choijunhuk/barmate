import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { CellarEntry } from '../../types'
import { data } from '../../lib/data'
import { openDaysLeft } from '../../lib/cellar'
import { getMoodRecommendation } from '../../lib/mood'
import { TYPE_LABEL } from '../../components/ui/WineCard'
import { useProfileStore } from '../../stores/useProfileStore'
import { useWineStore } from '../../stores/useWineStore'
import { useBarStore } from '../../stores/useBarStore'
import { matchAll } from '../../lib/canMake'
import { beverageUrl, searchBeverages } from '../../lib/search'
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

      <GlobalSearch />
      <OpenTimerBanner />
      <MoodBanner />
      <CanMakeWidget />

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

// 통합 검색 — 와인·스피릿·칵테일
function GlobalSearch() {
  const { wines, load } = useWineStore()
  const bar = useBarStore()
  const [q, setQ] = useState('')

  useEffect(() => {
    void load()
    void bar.load()
  }, [load, bar])

  const hits = useMemo(
    () => searchBeverages(q, wines, bar.spirits, bar.cocktails, 6),
    [q, wines, bar.spirits, bar.cocktails],
  )

  return (
    <div className="mt-4">
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="🔍 와인·위스키·칵테일 통합 검색"
        className="w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-wine-400"
      />
      {hits.length > 0 && (
        <div className="mt-1 overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
          {hits.map((h) => (
            <Link
              key={`${h.kind}-${h.id}`}
              to={beverageUrl(h)}
              className="flex items-center justify-between px-4 py-2.5 text-sm hover:bg-wine-50"
            >
              <span className="min-w-0 truncate">{h.name_ko}</span>
              <span className="shrink-0 text-[10px] text-gray-400">{h.sub}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

// 오픈 타이머 임박 배너: 딴 와인 중 남은 기한 1일 이하
function OpenTimerBanner() {
  const [entries, setEntries] = useState<CellarEntry[]>([])
  const { wines, load } = useWineStore()

  useEffect(() => {
    void load()
    void data.listCellarEntries().then(setEntries)
  }, [load])

  const urgent = useMemo(() => {
    const wineById = new Map(wines.map((w) => [w.id, w]))
    return entries
      .map((e) => {
        const wine = e.wine_id ? (wineById.get(e.wine_id) ?? null) : null
        return { entry: e, wine, dday: openDaysLeft(e, wine, new Date()) }
      })
      .filter((x) => x.dday !== null && x.dday >= 0 && x.dday <= 1)
  }, [entries, wines])

  if (urgent.length === 0) return null
  const { wine, dday } = urgent[0]

  return (
    <Link to="/cellar" className="mt-4 block rounded-2xl bg-red-50 p-4">
      <p className="text-sm font-bold text-red-700">
        ⏰ 열어둔 {wine ? TYPE_LABEL[wine.type] : '와인'},{' '}
        {dday === 0 ? '오늘까지 드세요!' : '내일까지 드세요!'}
      </p>
      <p className="mt-0.5 text-xs text-red-500">{wine?.name_ko}</p>
    </Link>
  )
}

// 계절·시간대 무드 추천 배너 — 전 카테고리 (와인 + 스피릿/칵테일)
function MoodBanner() {
  const mood = getMoodRecommendation(new Date())
  return (
    <Link
      to="/recommend"
      className="mt-4 block rounded-2xl border border-wine-100 bg-wine-50 p-4"
    >
      <p className="text-sm font-bold text-wine-800">
        {mood.emoji} {mood.title}
      </p>
      <p className="mt-0.5 text-xs text-wine-600">{mood.subtitle}</p>
      <p className="mt-0.5 text-xs text-amber-700">🥃 {mood.barNote}</p>
    </Link>
  )
}

// 내 바 기반 "지금 만들 수 있는 칵테일 N개" 위젯
function CanMakeWidget() {
  const bar = useBarStore()
  useEffect(() => {
    void bar.load()
  }, [bar])

  const readyCount = useMemo(() => {
    if (!bar.loaded) return null
    return matchAll(bar.canMakeContext()).filter(
      (m) => m.status === 'ready' || m.status === 'emergency',
    ).length
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bar.loaded, bar.inventory])

  if (readyCount === null) return null

  return (
    <Link to="/bar" className="mt-4 block rounded-2xl bg-gray-900 p-4 text-white">
      {bar.inventory.length === 0 ? (
        <>
          <p className="text-sm font-bold">🍸 홈바 시작하기</p>
          <p className="mt-0.5 text-xs text-gray-300">
            갖고 있는 술·믹서 2개만 등록하면 만들 수 있는 칵테일을 알려드려요
          </p>
        </>
      ) : (
        <>
          <p className="text-sm font-bold">
            🍸 지금 만들 수 있는 칵테일 <span className="text-amber-300">{readyCount}개</span>
          </p>
          <p className="mt-0.5 text-xs text-gray-300">
            보유 재료 {bar.inventory.length}개 기준 · 내 바에서 확인 →
          </p>
        </>
      )}
    </Link>
  )
}
