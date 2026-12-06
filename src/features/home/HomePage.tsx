import { useEffect, useMemo, useState, type KeyboardEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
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
import type { ActiveDeal } from '../../lib/data/types'
import { QUICK_FOODS } from '../pairing/constants'

const QUICK_EMOJI: Record<string, string> = {
  치킨: '🍗',
  피자: '🍕',
  족발: '🐷',
  마라탕: '🌶️',
}

function greeting(): string {
  const h = new Date().getHours()
  if (h < 6) return '깊은 밤이에요'
  if (h < 11) return '좋은 아침이에요'
  if (h < 17) return '나른한 오후예요'
  if (h < 22) return '하루의 끝, 한 잔'
  return '오늘도 수고했어요'
}

export default function HomePage() {
  const { profile, load } = useProfileStore()

  useEffect(() => {
    void load()
  }, [load])

  return (
    <div className="p-4">
      <header className="px-1 pt-3">
        <p className="text-xs font-medium tracking-wide text-copper-700 dark:text-copper-300">
          {greeting()}
        </p>
        <h1 className="font-display mt-1 text-2xl leading-snug text-ink">
          오늘 밤,
          <br />뭐 마실까요?
        </h1>
      </header>

      <GlobalSearch />
      {/* 풀폭 배너는 긴급(오픈타이머)·특가 2개까지 — 나머지는 2열로 강등해 첫 화면 위계 유지 */}
      <DealBanner />
      <OpenTimerBanner />
      <div className="mt-4 grid grid-cols-2 gap-3">
        <MoodBanner />
        <CanMakeWidget />
      </div>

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
        <h2 className="px-1 text-base font-bold text-ink">
          <span aria-hidden="true">🛵</span> 배달음식엔 이 와인
        </h2>
        <div className="mt-2 grid grid-cols-4 gap-2">
          {QUICK_FOODS.map((f) => (
            <Link
              key={f}
              to={`/pairing?q=${encodeURIComponent(f)}`}
              className="flex flex-col items-center gap-1 rounded-2xl bg-surface py-3 shadow-sm"
            >
              <span aria-hidden="true" className="text-2xl">{QUICK_EMOJI[f]}</span>
              <span className="text-xs font-medium">{f}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-5 grid grid-cols-2 gap-3">
        <Link to="/recommend" className="rounded-2xl bg-surface p-4 shadow-sm">
          <span aria-hidden="true" className="text-2xl">🍷</span>
          <p className="mt-1 font-semibold">맞춤 추천</p>
          <p className="text-xs text-faint">예산별 가성비 와인</p>
        </Link>
        <Link to="/party" className="rounded-2xl bg-surface p-4 shadow-sm">
          <span aria-hidden="true" className="text-2xl">🎉</span>
          <p className="mt-1 font-semibold">홈파티 모드</p>
          <p className="text-xs text-faint">인원·메뉴·예산으로 코스</p>
        </Link>
        <Link to="/gift" className="rounded-2xl bg-surface p-4 shadow-sm">
          <span aria-hidden="true" className="text-2xl">🎁</span>
          <p className="mt-1 font-semibold">선물 고르기</p>
          <p className="text-xs text-faint">실패 없는 안전 추천</p>
        </Link>
        <Link to="/guide" className="rounded-2xl bg-surface p-4 shadow-sm">
          <span aria-hidden="true" className="text-2xl">📖</span>
          <p className="mt-1 font-semibold">와인 입문</p>
          <p className="text-xs text-faint">용어사전 · 로드맵</p>
        </Link>
        <Link to="/bars" className="col-span-2 rounded-2xl bg-surface p-4 shadow-sm">
          <span aria-hidden="true" className="text-2xl">🍸</span>
          <p className="mt-1 font-semibold">주변 바</p>
          <p className="text-xs text-faint">근처 와인·칵테일·위스키바</p>
        </Link>
      </section>

      <section className="mt-5 grid grid-cols-2 gap-3">
        <Link to="/scan" className="rounded-2xl border border-dashed border-wine-300 p-4">
          <span aria-hidden="true" className="text-2xl">📷</span>
          <p className="mt-1 text-sm font-semibold">라벨 스캔</p>
        </Link>
        <Link to="/chat" className="rounded-2xl border border-dashed border-wine-300 p-4">
          <span aria-hidden="true" className="text-2xl">💬</span>
          <p className="mt-1 text-sm font-semibold">AI 소믈리에</p>
        </Link>
        <Link to="/menu-scan" className="col-span-2 rounded-2xl border border-dashed border-wine-300 p-4">
          <span aria-hidden="true" className="text-2xl">🧾</span>
          <p className="mt-1 text-sm font-semibold">메뉴판 스캔</p>
          <p className="text-xs text-faint">바에서 뭐 시킬지 골라드려요</p>
        </Link>
      </section>

      <p className="mt-6 text-center text-[11px] leading-relaxed text-faint">
        주류는 온라인 결제 후 매장 픽업만 가능합니다.
        <br />
        시세는 참고용이며 매장별로 다를 수 있어요.
      </p>
    </div>
  )
}

// 통합 검색 — 와인·스피릿·칵테일. 키보드 ↑↓/Enter 이동, 클리어, 결과 없음 상태
function GlobalSearch() {
  const { wines, load } = useWineStore()
  const bar = useBarStore()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [cursor, setCursor] = useState(-1)

  useEffect(() => {
    void load()
    void bar.load()
  }, [load, bar])

  const hits = useMemo(
    () => searchBeverages(q, wines, bar.spirits, bar.cocktails, 6),
    [q, wines, bar.spirits, bar.cocktails],
  )

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (hits.length === 0) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setCursor((c) => (c + 1) % hits.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setCursor((c) => (c <= 0 ? hits.length - 1 : c - 1))
    } else if (e.key === 'Enter' && cursor >= 0) {
      e.preventDefault()
      navigate(beverageUrl(hits[cursor]))
    } else if (e.key === 'Escape') {
      setQ('')
      setCursor(-1)
    }
  }

  return (
    <div className="mt-4">
      <div className="relative">
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setCursor(-1)
          }}
          onKeyDown={onKeyDown}
          role="combobox"
          aria-expanded={hits.length > 0}
          aria-label="와인·위스키·칵테일 통합 검색"
          placeholder="🔍 와인·위스키·칵테일 통합 검색"
          className="w-full rounded-2xl border border-line bg-surface px-4 py-3 pr-10 text-sm outline-none focus:border-wine-400"
        />
        {q && (
          <button
            type="button"
            aria-label="검색어 지우기"
            onClick={() => {
              setQ('')
              setCursor(-1)
            }}
            className="absolute top-1/2 right-1 grid h-11 w-11 -translate-y-1/2 place-items-center text-faint hover:text-ink"
          >
            ✕
          </button>
        )}
      </div>
      {hits.length > 0 && (
        <div className="mt-1 overflow-hidden rounded-xl border border-line bg-surface shadow-sm">
          {hits.map((h, i) => (
            <Link
              key={`${h.kind}-${h.id}`}
              to={beverageUrl(h)}
              className={`flex items-center justify-between px-4 py-2.5 text-sm hover:bg-wine-50 ${
                i === cursor ? 'bg-wine-50' : ''
              }`}
            >
              <span className="min-w-0 truncate">{h.name_ko}</span>
              <span className="shrink-0 text-[10px] text-faint">{h.sub}</span>
            </Link>
          ))}
        </div>
      )}
      {q.trim() !== '' && hits.length === 0 && (
        <p className="mt-1 rounded-xl border border-line bg-surface px-4 py-3 text-sm text-muted">
          "{q}" 검색 결과가 없어요 — 라벨 스캔으로 찾아보세요 📷
        </p>
      )}
    </div>
  )
}

// 자동 게시 특가 배너 — 7일 평균 대비 급락 감지
function DealBanner() {
  const { wines, load } = useWineStore()
  const [deals, setDeals] = useState<ActiveDeal[]>([])

  useEffect(() => {
    void load()
    void data.listActiveDeals().then(setDeals).catch(() => {})
  }, [load])

  if (deals.length === 0) return null
  const top = deals[0]
  const wine = wines.find((w) => w.id === top.wine_id)
  if (!wine) return null

  return (
    <Link to={`/wine/${top.wine_id}`} className="mt-4 block rounded-2xl bg-wine-700 p-4 text-white">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-copper-200">🔥 지금 특가 · 7일 평균 대비 -{top.drop_pct}%</p>
          <p className="mt-0.5 truncate font-bold">{wine.name_ko}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="nums text-lg font-black">{top.current_lowest.toLocaleString('ko-KR')}원</p>
          {deals.length > 1 && <p className="text-[10px] text-copper-200">외 {deals.length - 1}건</p>}
        </div>
      </div>
    </Link>
  )
}

// 오픈 타이머 임박 배너: 딴 와인 중 남은 기한 1일 이하
function OpenTimerBanner() {
  const [entries, setEntries] = useState<CellarEntry[]>([])
  const { wines, load } = useWineStore()

  useEffect(() => {
    void load()
    // 배너는 부가 기능 — 로드 실패 시 조용히 미표시 (unhandled rejection 방지)
    void data
      .listCellarEntries()
      .then(setEntries)
      .catch(() => {})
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
    <Link to="/recommend" className="block h-full rounded-2xl border border-wine-100 bg-wine-50 p-4">
      <p className="text-sm font-bold text-wine-800">
        <span aria-hidden="true">{mood.emoji}</span> {mood.title}
      </p>
      <p className="mt-0.5 text-xs text-wine-600">{mood.subtitle}</p>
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
    <Link to="/bar" className="block h-full rounded-2xl bg-wine-950 p-4 text-white">
      {bar.inventory.length === 0 ? (
        <>
          <p className="text-sm font-bold">
            <span aria-hidden="true">🍸</span> 홈바 시작하기
          </p>
          <p className="mt-0.5 text-xs text-wine-200">재료 2개만 등록해 보세요</p>
        </>
      ) : (
        <>
          <p className="text-sm font-bold">
            <span aria-hidden="true">🍸</span> 만들 수 있는 칵테일{' '}
            <span className="text-copper-300">{readyCount}개</span>
          </p>
          <p className="mt-0.5 text-xs text-wine-200">재료 {bar.inventory.length}개 기준 →</p>
        </>
      )}
    </Link>
  )
}
