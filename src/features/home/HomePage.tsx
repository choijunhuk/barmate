import { useEffect, useMemo, useState, type KeyboardEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { CellarEntry, Wine } from '../../types'
import { data } from '../../lib/data'
import { loadAiKey, isKeyRemembered } from '../../lib/ai/keyStore'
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
import PersonalRecommendations from './PersonalRecommendations'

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
      <header className="relative px-1 pt-3">
        <p className="text-xs font-medium tracking-wide text-copper-700 dark:text-copper-300">
          {greeting()}
        </p>
        <Link to="/search" className="absolute right-0 top-0 flex min-h-11 items-center text-xs font-semibold text-wine-700 dark:text-wine-300">
          사진으로 둘러보기 ›
        </Link>
        <h1 className="font-display mt-1 text-2xl leading-snug text-ink">
          오늘은 뭐 마실까요?
        </h1>
      </header>

      <GlobalSearch />
      <DiarySummary />
      <AiTools />
      <div className="mt-4 grid grid-cols-2 gap-3">
        <MoodBanner />
        <CanMakeWidget />
      </div>
      <PersonalRecommendations />
      <DealBanner />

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
        {/* 가로 전체 칸은 세로 카드로 두면 오른쪽이 비어 보여서 한 줄 행으로 */}
        <Link
          to="/bars"
          className="col-span-2 flex items-center gap-3 rounded-2xl bg-surface p-4 shadow-sm"
        >
          <span aria-hidden="true" className="text-2xl">🍸</span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">주변 바</span>
            <span className="block text-xs text-faint">근처 와인·칵테일·위스키바</span>
          </span>
          <span aria-hidden="true" className="text-lg text-faint">›</span>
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

// AI 기능은 사용자가 등록한 키로 동작한다. 탐색 카드(위 그리드)와 구분되게 한 판의 목록 행으로 묶는다.
const AI_TOOLS = [
  { to: '/scan', emoji: '📷', title: '라벨 스캔', hint: '병 라벨을 찍으면 어떤 술인지 찾아드려요' },
  { to: '/chat', emoji: '💬', title: 'AI 소믈리에', hint: '취향·안주·예산을 물어보세요' },
  { to: '/menu-scan', emoji: '🧾', title: '메뉴판 스캔', hint: '바에서 뭐 시킬지 골라드려요' },
  { to: '/aisle-scan', emoji: '🛒', title: '매대 스캔', hint: '마트 진열대를 찍으면 살 만한 술을 골라드려요' },
] as const

function AiTools() {
  const provider = loadAiKey()?.provider
  return (
    <section className="mt-3 rounded-3xl border border-line bg-surface px-3 pb-3">
      <div className="flex items-center justify-between px-1">
        <h2 className="font-bold text-ink">AI 도우미</h2>
        <Link to="/settings/ai" className="flex min-h-11 items-center text-xs font-semibold text-wine-600 dark:text-wine-300">
          내 AI 키 설정
        </Link>
      </div>
      <p className="mb-3 px-1 text-xs text-muted">
        {provider
          ? `${provider === 'gemini' ? 'Gemini' : 'Claude'} · ${isKeyRemembered() ? '이 기기에 저장됨' : '이 탭에서만 사용'}`
          : 'AI 기능에만 개인 키가 필요해요. 검색과 기록은 키 없이도 돼요.'}
      </p>
      <ul className="grid grid-cols-4 gap-1">
        {AI_TOOLS.map((t) => (
          <li key={t.to}>
            <Link to={t.to} title={t.hint} className="flex h-full flex-col items-center gap-1 rounded-xl bg-surface-2 px-1 py-2 text-center text-xs font-semibold text-ink">
              <span aria-hidden="true" className="text-xl">{t.emoji}</span>
              {t.title}
              <span className="sr-only">{t.hint}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

// 통합 검색 — 와인·스피릿·칵테일. 키보드 ↑↓/Enter 이동, 클리어, 결과 없음 상태
function GlobalSearch() {
  const { wines, load } = useWineStore()
  const bar = useBarStore()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [cursor, setCursor] = useState(-1)
  const [recent, setRecent] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('barmate-recent-beverages') ?? '[]')
      return Array.isArray(saved) ? saved.filter((item): item is string => typeof item === 'string').slice(0, 5) : []
    } catch {
      return []
    }
  })

  function remember(kind: string, id: string) {
    const next = [`${kind}:${id}`, ...recent.filter((item) => item !== `${kind}:${id}`)].slice(0, 5)
    setRecent(next)
    try { localStorage.setItem('barmate-recent-beverages', JSON.stringify(next)) } catch { /* Storage may be unavailable. */ }
  }

  function clearRecent() {
    setRecent([])
    try { localStorage.removeItem('barmate-recent-beverages') } catch { /* Storage may be unavailable. */ }
  }

  useEffect(() => {
    void load()
    void bar.load()
  }, [load, bar])

  const hits = useMemo(
    () => searchBeverages(q, wines, bar.spirits, bar.cocktails, 6, bar.ingredients, bar.recipes),
    [q, wines, bar.spirits, bar.cocktails, bar.ingredients, bar.recipes],
  )
  const recentHits = recent.flatMap((key) => {
    const [kind, id] = key.split(':')
    const item = kind === 'wine' ? wines.find((w) => w.id === id)
      : kind === 'spirit' ? bar.spirits.find((s) => s.id === id)
      : kind === 'cocktail' ? bar.cocktails.find((c) => c.id === id) : undefined
    return item ? [{ kind: kind as 'wine' | 'spirit' | 'cocktail', id, name_ko: item.name_ko, name_en: item.name_en, sub: kind === 'wine' ? '와인' : kind === 'spirit' ? '스피릿' : '칵테일' }] : []
  })

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Escape') {
      setQ('')
      setCursor(-1)
    } else if (e.key === 'ArrowDown' && hits.length) {
      e.preventDefault()
      setCursor((c) => (c + 1) % hits.length)
    } else if (e.key === 'ArrowUp' && hits.length) {
      e.preventDefault()
      setCursor((c) => (c <= 0 ? hits.length - 1 : c - 1))
    } else if (e.key === 'Enter' && q.trim()) {
      e.preventDefault()
      if (cursor >= 0 && hits[cursor]) remember(hits[cursor].kind, hits[cursor].id)
      navigate(cursor >= 0 && hits[cursor] ? beverageUrl(hits[cursor]) : `/search?q=${encodeURIComponent(q.trim())}`)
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
          aria-autocomplete="list"
          aria-controls={hits.length > 0 ? 'home-search-results' : undefined}
          aria-activedescendant={cursor >= 0 && hits[cursor] ? `home-search-result-${cursor}` : undefined}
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
      {!q.trim() && recentHits.length > 0 && (
        <section className="mt-2 rounded-xl border border-line bg-surface px-4 py-2" aria-label="최근 본 술">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-faint">최근 본 술</span>
            <button type="button" onClick={clearRecent} className="min-h-11 px-2 text-xs text-faint">기록 지우기</button>
          </div>
          <div className="flex flex-wrap gap-2 pb-2">
            {recentHits.map((h) => <Link key={`${h.kind}-${h.id}`} to={beverageUrl(h)} onClick={() => remember(h.kind, h.id)} className="rounded-full bg-surface-2 px-3 py-2 text-xs text-ink">{h.name_ko}</Link>)}
          </div>
        </section>
      )}
      {hits.length > 0 && (
        <div id="home-search-results" role="listbox" className="mt-1 overflow-hidden rounded-xl border border-line bg-surface shadow-sm">
          {hits.map((h, i) => (
            <Link
              key={`${h.kind}-${h.id}`}
              id={`home-search-result-${i}`}
              role="option"
              aria-selected={i === cursor}
              to={beverageUrl(h)}
              onClick={() => remember(h.kind, h.id)}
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
      {q.trim() && (
        <Link to={`/search?q=${encodeURIComponent(q.trim())}`} className="mt-1 block rounded-xl bg-wine-50 px-4 py-2.5 text-center text-sm font-semibold text-wine-800">
          전체 검색 결과 보기 →
        </Link>
      )}
      {q.trim() !== '' && hits.length === 0 && (
        <p className="mt-1 rounded-xl border border-line bg-surface px-4 py-3 text-sm text-muted">
          "{q}" 검색 결과가 없어요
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
function DiarySummary() {
  const [entries, setEntries] = useState<CellarEntry[] | null>(null)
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
    return (entries ?? [])
      .map((e) => {
        const wine = e.wine_id ? (wineById.get(e.wine_id) ?? null) : null
        return { entry: e, wine, dday: openDaysLeft(e, wine, new Date()) }
      })
      .filter((x) => x.dday !== null && x.dday >= 0 && x.dday <= 1)
  }, [entries, wines])

  return (
    <>
      <div className="mt-3 flex items-center justify-between rounded-2xl bg-wine-950 px-4 text-sm text-white dark:bg-wine-900">
        <Link to="/cellar" className="flex min-h-12 flex-1 items-center gap-2 font-semibold">
          셀러 다이어리
          <span className="text-xs font-normal text-wine-200">
            {entries && (entries.length ? `기록 ${entries.length}개` : '첫 기록 남기기')}
          </span>
        </Link>
        <Link to="/cellar/stats" className="flex min-h-12 items-center text-xs">내 통계 ›</Link>
      </div>
      {urgent.length > 0 && <TimerAlert {...urgent[0]} />}
    </>
  )
}

function TimerAlert({ wine, dday }: { wine: Wine | null; dday: number | null }) {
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
      className="block h-full rounded-2xl border border-wine-100 bg-wine-50 p-4"
    >
      <p className="text-sm font-bold text-wine-800">
        <span aria-hidden="true">{mood.emoji}</span> {mood.title}
      </p>
      {/* text-wine-600은 다크 전역 보정 대상이 아니라 어두운 배경에서 묻힌다 */}
      <p className="mt-0.5 text-xs text-wine-600 dark:text-wine-200">{mood.subtitle}</p>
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
    // wine-950은 다크 캔버스(#14100d)와 거의 같아 카드가 사라지므로 다크에선 한 단계 밝게
    <Link to="/bar" className="block h-full rounded-2xl bg-wine-950 p-4 text-white dark:bg-wine-900">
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
