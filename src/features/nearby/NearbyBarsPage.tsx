import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import type { CellarEntry } from '../../types'
import { data } from '../../lib/data'
import { track } from '../../lib/analytics'
import { BAR_KINDS, BAR_KIND_LABEL, parseBarKind } from '../../lib/barPlace'
import { computeBarTaste } from '../../lib/barTaste'
import { groupVisits } from '../../lib/barVisits'
import { entryDisplayName } from '../../lib/cellar'
import { SEOUL_REGIONS, getCurrentPosition } from '../../lib/geo'
import { getKakaoKey } from '../../lib/kakao'
import { searchNearbyBars } from '../../lib/places'
import type { NearbyBar } from '../../lib/places'
import { Empty, ErrorState, ListSkeleton } from '../../components/ui/states'
import KakaoMap from '../../components/KakaoMap'
import { useBarStore } from '../../stores/useBarStore'
import { useWineStore } from '../../stores/useWineStore'
import BarCard from './BarCard'
import { buildBarSections, visitedList } from './barList'
import type { BarListItem, BarTab } from './barList'

type Position = { lat: number; lng: number }
type Status = 'loading' | 'ready' | 'error'

const DEFAULT_RADIUS_M = 2000
const WIDE_RADIUS_M = 5000
const POSITION_WATCHDOG_MS = 8000
const TABS: BarTab[] = ['recommend', ...BAR_KINDS]
const tabLabel = (t: BarTab) => (t === 'recommend' ? '추천' : BAR_KIND_LABEL[t])

export default function NearbyBarsPage() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const tab: BarTab = parseBarKind(params.get('kind')) ?? 'recommend'

  const { wines, load: loadWines } = useWineStore()
  const { spirits, cocktails, load: loadBar } = useBarStore()

  const [entries, setEntries] = useState<CellarEntry[] | null>(null)
  const [pos, setPos] = useState<Position | null>(null)
  const [posResolved, setPosResolved] = useState(false)
  const [region, setRegion] = useState(0)
  const [radiusM, setRadiusM] = useState(DEFAULT_RADIUS_M)
  const [attempt, setAttempt] = useState(0)
  const [results, setResults] = useState<NearbyBar[]>([])
  const [status, setStatus] = useState<Status>('loading')
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const hasKey = getKakaoKey() !== null
  const posDenied = posResolved && pos === null
  const center = pos ?? SEOUL_REGIONS[region]

  useEffect(() => {
    void loadWines()
    void loadBar()
    void data.listCellarEntries().then(setEntries, () => setEntries([]))
  }, [loadWines, loadBar])

  // 위치 프롬프트에 끝내 답이 없어도 스켈레톤에 갇히지 않게, 기본 지역으로 검색을 시작한다.
  // 늦게라도 위치가 오면 pos를 채워 그 위치로 다시 검색한다.
  useEffect(() => {
    let active = true
    const watchdog = setTimeout(() => setPosResolved(true), POSITION_WATCHDOG_MS)
    void getCurrentPosition().then((p) => {
      if (!active) return
      clearTimeout(watchdog)
      setPos((prev) => p ?? prev)
      setPosResolved(true)
    })
    return () => {
      active = false
      clearTimeout(watchdog)
    }
  }, [])

  // 위치 확인 전에는 검색하지 않는다. 늦게 도착한 응답은 cleanup 플래그로 버린다.
  useEffect(() => {
    if (!hasKey || !posResolved) return
    let cancelled = false
    setStatus('loading')
    searchNearbyBars(center, radiusM).then(
      (r) => {
        if (cancelled) return
        setResults(r)
        setStatus('ready')
      },
      () => {
        if (!cancelled) setStatus('error')
      },
    )
    return () => {
      cancelled = true
    }
  }, [hasKey, posResolved, center, radiusM, attempt])

  const visits = useMemo(() => {
    const wineById = new Map(wines.map((w) => [w.id, w]))
    const spiritById = new Map(spirits.map((s) => [s.id, s]))
    const cocktailById = new Map(cocktails.map((c) => [c.id, c]))
    return groupVisits(entries ?? [], (e) => entryDisplayName(e, wineById, spiritById, cocktailById))
  }, [entries, wines, spirits, cocktails])
  const taste = useMemo(() => computeBarTaste(entries ?? [], spirits, cocktails), [entries, spirits, cocktails])

  const { revisit, rest } = useMemo(
    () => buildBarSections({ tab, results, visits, center, radiusM, taste }),
    [tab, results, visits, center, radiusM, taste],
  )
  const count = revisit.length + rest.length
  const shown = hasKey && entries !== null && status === 'ready'

  // 좌표·장소명 없이 탭과 결과 수만 보낸다.
  useEffect(() => {
    if (shown) track('bars_view', { tab, count })
  }, [shown, tab, count])

  // 새 배열 참조로 KakaoMap effect가 매 렌더 재실행돼 지도를 재생성하지 않도록 메모이즈
  const markers = useMemo(
    () => [...revisit, ...rest].map((i) => ({ id: i.id, lat: i.place.lat, lng: i.place.lng, title: i.place.name })),
    [revisit, rest],
  )
  const onSelect = useCallback((id: string) => {
    setSelectedId(id)
    document.getElementById('bar-' + id)?.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
  }, [])
  const onRecordVisit = useCallback(
    (item: BarListItem) => {
      navigate('/cellar', { state: { addPlace: item.place } })
    },
    [navigate],
  )
  const onScanMenu = useCallback(
    (item: BarListItem) => {
      navigate('/menu-scan', { state: { place: item.place } })
    },
    [navigate],
  )
  const selectTab = (next: BarTab) => {
    const p = new URLSearchParams(params)
    if (next === 'recommend') p.delete('kind')
    else p.set('kind', next)
    setParams(p, { replace: true })
  }

  const renderCard = (item: BarListItem, showVisitDrinks: boolean) => (
    <BarCard
      key={item.id}
      item={item}
      selected={item.id === selectedId}
      showVisitDrinks={showVisitDrinks}
      onRecordVisit={onRecordVisit}
      onScanMenu={onScanMenu}
    />
  )

  let body
  if (entries === null || (hasKey && status === 'loading')) {
    body = <ListSkeleton />
  } else if (!hasKey) {
    const visited = visitedList(visits, center).filter((i) => tab === 'recommend' || i.place.kind === tab)
    body = (
      <div className="mt-4 space-y-2">
        <p className="rounded-2xl bg-surface-2 p-3 text-center text-xs text-faint">
          지도 키가 설정되면 주변 바를 찾을 수 있어요
        </p>
        {visited.length === 0 ? (
          <Empty title={tab === 'recommend' ? '가본 바가 아직 없어요' : `가본 ${BAR_KIND_LABEL[tab]}가 아직 없어요`} />
        ) : (
          visited.map((item) => renderCard(item, true))
        )}
      </div>
    )
  } else if (status === 'error') {
    body = <ErrorState message="주변 바를 불러오지 못했어요" onRetry={() => setAttempt((n) => n + 1)} />
  } else if (count === 0) {
    body = (
      <div className="flex flex-col items-center gap-3 py-16 text-center">
        <p className="font-medium text-ink">반경 {radiusM / 1000}km에서 바를 찾지 못했어요</p>
        {radiusM === DEFAULT_RADIUS_M && (
          <button
            type="button"
            onClick={() => setRadiusM(WIDE_RADIUS_M)}
            className="rounded-full bg-wine-700 px-4 py-2 text-sm font-medium text-white"
          >
            5km로 넓혀 보기
          </button>
        )}
      </div>
    )
  } else {
    body = (
      <>
        <div className="mt-3">
          <KakaoMap markers={markers} center={center} onSelect={onSelect} />
        </div>
        <div className="mt-4 space-y-2">
          {revisit.length > 0 && (
            <section className="space-y-2">
              <h2 className="px-1 text-sm font-semibold">⭐ 다시 갈 만한 곳</h2>
              {revisit.map((item) => renderCard(item, true))}
            </section>
          )}
          {tab === 'recommend' && rest.length > 0 && (
            <p className="px-1 text-xs text-muted">
              {taste ? `💡 ${taste.reason}` : '기록이 쌓이면 취향순으로 바뀌어요'}
            </p>
          )}
          {rest.map((item) => renderCard(item, false))}
        </div>
      </>
    )
  }

  return (
    <div className="p-4">
      <h1 className="px-1 text-xl font-bold font-display">주변 바</h1>
      <div className="mt-3 rounded-2xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-800">
        🚗 음주 후엔 운전하지 마세요
      </div>

      {posDenied && (
        <div className="mt-3">
          <label htmlFor="region" className="px-1 text-xs text-faint">
            위치 권한이 꺼져 있어요 — 지역을 선택하세요
          </label>
          <select
            id="region"
            value={region}
            onChange={(e) => setRegion(Number(e.target.value))}
            className="mt-1 w-full rounded-2xl border border-line bg-surface px-4 py-3 text-sm"
          >
            {SEOUL_REGIONS.map((r, i) => (
              <option key={r.name} value={i}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div role="tablist" className="mt-3 flex gap-2">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={t === tab}
            onClick={() => selectTab(t)}
            className={`rounded-full px-3 py-1.5 text-sm font-medium ${
              t === tab ? 'bg-wine-700 text-white' : 'bg-surface-2 text-muted'
            }`}
          >
            {tabLabel(t)}
          </button>
        ))}
      </div>

      {body}
    </div>
  )
}
