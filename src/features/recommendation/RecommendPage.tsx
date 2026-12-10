import { useEffect, useMemo, useState } from 'react'
import { track } from '../../lib/analytics'
import { Link } from 'react-router-dom'
import { recommend, spinRoulette } from '../../lib/recommend'
import { encodeProfile } from '../../lib/share'
import type { Wine, WineType } from '../../types'
import { useProfileStore } from '../../stores/useProfileStore'
import { useWineStore } from '../../stores/useWineStore'
import WineCard, { TYPE_LABEL } from '../../components/ui/WineCard'
import { Empty, ListSkeleton } from '../../components/ui/states'

const BUDGET_TABS = [
  { label: '1만원대', min: 10000, max: 20000 },
  { label: '2~3만원', min: 20000, max: 40000 },
  { label: '5만원대', min: 40000, max: 100000 },
  { label: '10만원+', min: 100000, max: Infinity },
]

const DEFAULT_PROFILE = {
  taste_sweetness: 3,
  taste_acidity: 3,
  taste_body: 3,
  taste_adventure: 3,
}

function defaultTabIndex(budget: number): number {
  const i = BUDGET_TABS.findIndex((t) => budget >= t.min && budget < t.max)
  return i === -1 ? 1 : i
}

export default function RecommendPage() {
  useEffect(() => { track('recommend_view') }, [])
  const { profile, load: loadProfile } = useProfileStore()
  const { wines, loaded, load } = useWineStore()
  const [tab, setTab] = useState<number | null>(null)

  useEffect(() => {
    void load()
    void loadProfile()
  }, [load, loadProfile])

  const activeTab = tab ?? (profile ? defaultTabIndex(profile.budget_default) : 1)
  const taste = profile ?? DEFAULT_PROFILE

  const { picks, hasExplorationSlot } = useMemo(() => {
    const { min, max } = BUDGET_TABS[activeTab]
    const pool = wines.filter((w) => w.avg_price_krw != null && w.avg_price_krw >= min && w.avg_price_krw < max)
    const count = 6
    const picks = recommend(taste, pool, { count })
    // 엔진이 실제로 탐험 슬롯을 교체한 조건과 동일하게 판정 (recommend.ts 참조)
    const hasExplorationSlot =
      taste.taste_adventure >= 4 && picks.length === count && pool.length > count
    return { picks, hasExplorationSlot }
  }, [wines, taste, activeTab])

  if (!loaded) return <ListSkeleton />

  return (
    <div className="p-4">
      <h1 className="px-1 text-xl font-bold font-display">취향 맞춤 추천</h1>

      {!profile && (
        <Link
          to="/onboarding"
          className="mt-3 block rounded-2xl bg-wine-600 p-4 text-center text-sm font-medium text-white"
        >
          🎯 30초 취향 테스트하고 진짜 내 취향 추천받기 →
        </Link>
      )}

      <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
        {BUDGET_TABS.map((t, i) => (
          <button
            key={t.label}
            type="button"
            onClick={() => setTab(i)}
            className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition ${
              activeTab === i ? 'bg-wine-600 text-white' : 'bg-surface-2 text-muted'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-4 space-y-3">
        {picks.length === 0 ? (
          <Empty title="이 가격대엔 아직 와인이 없어요" hint="다른 예산을 골라보세요" />
        ) : (
          picks.map((w, i) => (
            <WineCard
              key={w.id}
              wine={w}
              reason={
                profile && hasExplorationSlot && i === picks.length - 1
                  ? '탐험 슬롯! 평소 취향과 다른 새로운 시도'
                  : undefined
              }
            />
          ))
        )}
      </div>

      <Roulette wines={wines} />
      {profile?.onboarding_completed && <ShareTasteButton />}
      <p className="mt-6 text-center text-[11px] text-faint">
        시세는 참고용이며 매장별로 다를 수 있어요
      </p>
    </div>
  )
}

function ShareTasteButton() {
  const profile = useProfileStore((s) => s.profile)
  const [copied, setCopied] = useState(false)
  if (!profile) return null

  async function share() {
    const url = `${location.origin}/share/${encodeProfile(profile!)}`
    try {
      if (navigator.share) {
        await navigator.share({ title: '내 와인 취향', url })
        return
      }
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // 사용자가 공유 시트를 닫은 경우 등 — 무시
    }
  }

  return (
    <button
      type="button"
      onClick={share}
      className="mt-4 w-full rounded-2xl border border-wine-200 py-3 text-sm font-medium text-wine-700"
    >
      {copied ? '✅ 링크 복사됨!' : '🔗 내 취향 공유하고 친구와 궁합 보기'}
    </button>
  )
}

function Roulette({ wines }: { wines: Wine[] }) {
  const [type, setType] = useState<WineType | undefined>(undefined)
  const [budgetMax, setBudgetMax] = useState<number | undefined>(40000)
  const [result, setResult] = useState<Wine | null>(null)
  const [flipping, setFlipping] = useState(false)

  function spin() {
    setFlipping(true)
    setResult(null)
    setTimeout(() => {
      setResult(spinRoulette(wines, { type, budgetMax }))
      setFlipping(false)
    }, 600)
  }

  return (
    <section className="mt-8 rounded-3xl bg-wine-950 p-5 text-white">
      <h2 className="text-lg font-bold">🎰 오늘의 와인 룰렛</h2>
      <p className="mt-1 text-xs text-wine-200">조건 걸고 운명의 한 병 뽑기</p>

      <div className="mt-3 flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setType(undefined)}
          className={`rounded-full px-3 py-1 text-xs ${!type ? 'bg-surface text-wine-900' : 'bg-wine-800 text-wine-200'}`}
        >
          전체
        </button>
        {(Object.keys(TYPE_LABEL) as WineType[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setType(t)}
            className={`rounded-full px-3 py-1 text-xs ${type === t ? 'bg-surface text-wine-900' : 'bg-wine-800 text-wine-200'}`}
          >
            {TYPE_LABEL[t]}
          </button>
        ))}
      </div>
      <div className="mt-2 flex gap-1.5">
        {[20000, 40000, 100000, undefined].map((b) => (
          <button
            key={b ?? 'all'}
            type="button"
            onClick={() => setBudgetMax(b)}
            className={`rounded-full px-3 py-1 text-xs ${budgetMax === b ? 'bg-surface text-wine-900' : 'bg-wine-800 text-wine-200'}`}
          >
            {b ? `~${b / 10000}만원` : '무제한'}
          </button>
        ))}
      </div>

      <div className="mt-4 [perspective:800px]">
        <div
          className={`transition-transform duration-500 [transform-style:preserve-3d] ${
            flipping ? '[transform:rotateY(180deg)]' : ''
          }`}
        >
          {result ? (
            <div className="rounded-2xl bg-surface p-1 text-ink">
              <WineCard wine={result} />
            </div>
          ) : (
            <div className="flex h-28 items-center justify-center rounded-2xl border-2 border-dashed border-wine-700 text-4xl">
              {flipping ? '🌀' : '🍷'}
            </div>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={spin}
        disabled={flipping}
        className="mt-4 w-full rounded-full bg-wine-500 py-3 font-bold transition active:scale-95 disabled:opacity-50"
      >
        {result ? '다시 뽑기' : '뽑기!'}
      </button>
    </section>
  )
}
