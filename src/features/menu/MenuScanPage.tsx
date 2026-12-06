import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { aiAvailable, aiErrorView, scanMenu } from '../../lib/ai'
import { MENU_IMAGE, MENU_TOTAL_LIMIT, mergeMenuItems } from '../../lib/ai/menu'
import type { MenuDb, MenuItem, MenuKind } from '../../lib/ai/menu'
import AiKeyRequired from '../../components/ui/AiKeyRequired'
import { formatKrw } from '../../components/ui/WineCard'
import { compressImage } from '../../lib/cellar'
import { computeMenuTaste, isPickable, rankMenu } from '../../lib/menuPick'
import type { MenuRow } from '../../lib/menuPick'
import type { AddDrink } from '../../lib/addDrink'
import { isBarPlace } from '../../lib/barPlace'
import { data } from '../../lib/data'
import { track } from '../../lib/analytics'
import { useProfileStore } from '../../stores/useProfileStore'
import { useWineStore } from '../../stores/useWineStore'
import { useBarStore } from '../../stores/useBarStore'
import type { CellarEntry } from '../../types'
import { clearMenuSession, loadMenuSession, saveMenuSession } from './menuSession'

const MAX_PAGES = 4

const GROUPS: { kind: MenuKind; title: string }[] = [
  { kind: 'cocktail', title: '칵테일' },
  { kind: 'spirit', title: '위스키·스피릿' },
  { kind: 'wine', title: '와인' },
  { kind: 'beer', title: '맥주' },
  { kind: 'non_alcoholic', title: '논알콜' },
  { kind: 'other', title: '기타' },
]

const DETAIL_PATH = { wine: 'wine', spirit: 'spirit', cocktail: 'cocktail' } as const

// "오늘 마신 술도 추천에 넣기" 선택은 기기에 기억한다 (스캔 결과가 아니라 켬/끔 값 하나뿐).
const INCLUDE_TONIGHT_KEY = 'winemate.menuIncludeTonight'

function loadIncludeTonight(): boolean {
  try {
    return localStorage.getItem(INCLUDE_TONIGHT_KEY) === '1'
  } catch {
    return false
  }
}

function saveIncludeTonight(on: boolean): void {
  try {
    if (on) localStorage.setItem(INCLUDE_TONIGHT_KEY, '1')
    else localStorage.removeItem(INCLUDE_TONIGHT_KEY)
  } catch {
    // 저장하지 못해도 지금 화면에는 적용된다
  }
}

function addDrinkFor(row: MenuRow): AddDrink {
  return row.match
    ? { kind: row.match.kind, id: row.match.id, name: row.match.name_ko }
    : { name: row.item.name_ko ?? row.item.name }
}

function PickCard({ row, onRecord }: { row: MenuRow; onRecord: (row: MenuRow) => void }) {
  const { item, match } = row
  return (
    <li className="rounded-2xl bg-surface p-4 shadow-sm">
      <div className="flex items-baseline justify-between gap-2">
        <div className="min-w-0">
          <p className="text-lg font-bold">{item.name_ko ?? item.name}</p>
          {item.name_ko && item.name !== item.name_ko && <p className="text-xs text-faint">{item.name}</p>}
        </div>
        {item.price_krw !== null && <p className="nums shrink-0 font-bold text-wine-700">{formatKrw(item.price_krw)}</p>}
      </div>
      {item.desc && <p className="mt-1 line-clamp-2 text-xs text-faint">{item.desc}</p>}
      <p className="mt-2 text-sm text-muted">
        <span aria-hidden="true">💡</span> {row.reasons.join(' · ')}
      </p>
      <div className="mt-3 flex gap-2">
        {match && (
          <Link
            to={`/${DETAIL_PATH[match.kind]}/${match.id}`}
            className="flex-1 rounded-xl border border-wine-300 py-2 text-center text-sm font-medium text-wine-700"
          >
            상세 보기
          </Link>
        )}
        <button
          type="button"
          onClick={() => onRecord(row)}
          className="flex-1 rounded-xl bg-wine-600 py-2 text-sm font-bold text-white"
        >
          이걸로 기록
        </button>
      </div>
    </li>
  )
}

export default function MenuScanPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const rawPlace = (location.state as { place?: unknown } | null)?.place
  const place = isBarPlace(rawPlace) ? rawPlace : null
  const placeId = place?.kakao_id ?? null

  const profile = useProfileStore((s) => s.profile)
  const loadProfile = useProfileStore((s) => s.load)
  const wines = useWineStore((s) => s.wines)
  const loadWines = useWineStore((s) => s.load)
  const spirits = useBarStore((s) => s.spirits)
  const cocktails = useBarStore((s) => s.cocktails)
  const loadBar = useBarStore((s) => s.load)

  const [items, setItems] = useState<MenuItem[]>(() => loadMenuSession(placeId)?.items ?? [])
  const [pages, setPages] = useState(() => loadMenuSession(placeId)?.pages ?? 0)
  const [entries, setEntries] = useState<CellarEntry[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<{ message: string; showSettingsLink: boolean } | null>(null)
  const [includeTonight, setIncludeTonight] = useState(loadIncludeTonight)

  const busyRef = useRef(false)
  const includeTonightRef = useRef(includeTonight)
  const entriesRef = useRef<Promise<CellarEntry[]> | null>(null)
  const nextInputRef = useRef<HTMLInputElement>(null)

  const hasKey = aiAvailable()

  function loadEntries(): Promise<CellarEntry[]> {
    entriesRef.current ??= data.listCellarEntries().catch(() => [])
    return entriesRef.current
  }

  useEffect(() => {
    if (!hasKey) return
    let active = true
    void loadProfile()
    void loadWines()
    void loadBar()
    void loadEntries().then((e) => {
      if (active) setEntries(e)
    })
    return () => {
      active = false
    }
  }, [hasKey, loadProfile, loadWines, loadBar])

  const db: MenuDb = useMemo(() => ({ wines, spirits, cocktails }), [wines, spirits, cocktails])
  // "오늘 밤" 기준 시각은 기록·DB가 바뀔 때 다시 잡힌다 (화면을 새벽 6시를 넘겨 켜두면 다음 변경 전까지는 이전 기준)
  const taste = useMemo(() => computeMenuTaste(entries ?? [], profile, db), [entries, profile, db])
  const { rows, picks } = useMemo(
    () => rankMenu(items, taste, db, { includeTonight }),
    [items, taste, db, includeTonight],
  )
  const hasTonightRows = rows.some((r) => r.drankTonight)
  // 추천이 빈 이유가 "오늘 마신 술 빼기" 때문인지 — 그럴 때만 안내 문구를 바꾼다
  const onlyTonightPickable = !includeTonight && rows.some((r) => r.drankTonight && isPickable(r))

  function toggleTonight(on: boolean) {
    includeTonightRef.current = on
    setIncludeTonight(on)
    saveIncludeTonight(on)
  }

  if (!hasKey) {
    return (
      <div className="p-6">
        <h1 className="text-xl font-bold font-display">
          <span aria-hidden="true">🧾</span> 메뉴판 스캔
        </h1>
        <div className="mt-4">
          <AiKeyRequired
            title="메뉴판 스캔"
            description="AI 키를 등록하면 메뉴판을 찍어 내 취향에 맞는 술을 골라드려요"
          />
        </div>
      </div>
    )
  }

  async function onFile(file: File, append: boolean) {
    if (busyRef.current) return
    busyRef.current = true
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const compressed = await compressImage(file, MENU_IMAGE)
      const found = await scanMenu(compressed)
      const nextItems = append ? mergeMenuItems(items, found) : found
      if (nextItems.length === 0) {
        setItems([])
        setPages(0)
        setNotice('메뉴를 찾지 못했어요. 메뉴판 글씨가 화면에 꽉 차게, 밝은 곳에서 다시 찍어보세요.')
        return
      }
      if (append && nextItems.length === items.length) {
        setNotice('이 페이지에서 메뉴를 찾지 못했어요')
        return
      }
      const nextPages = append ? pages + 1 : 1
      // 이 순간 불러와 있는 취향 데이터로 추천 개수를 센다.
      const latestEntries = await loadEntries()
      const bar = useBarStore.getState()
      const latestDb: MenuDb = { wines: useWineStore.getState().wines, spirits: bar.spirits, cocktails: bar.cocktails }
      const latestTaste = computeMenuTaste(latestEntries, useProfileStore.getState().profile, latestDb)
      const pickCount = rankMenu(nextItems, latestTaste, latestDb, {
        includeTonight: includeTonightRef.current,
      }).picks.length
      setItems(nextItems)
      setPages(nextPages)
      saveMenuSession({ placeId, items: nextItems, pages: nextPages, savedAt: Date.now() })
      track('menu_scan', { items: nextItems.length, picks: pickCount, pages: nextPages })
    } catch (e) {
      setError(aiErrorView(e, '메뉴판을 읽지 못했어요. 글씨가 잘 보이게 다시 찍어주세요 📷'))
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  function pick(e: React.ChangeEvent<HTMLInputElement>, append: boolean) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (f) void onFile(f, append)
  }

  function reset() {
    clearMenuSession()
    setItems([])
    setPages(0)
    setNotice(null)
    setError(null)
  }

  function record(row: MenuRow) {
    const addDrink = addDrinkFor(row)
    navigate('/cellar', { state: place ? { addPlace: place, addDrink } : { addDrink } })
  }

  const hasItems = items.length > 0
  const atLimit = items.length >= MENU_TOTAL_LIMIT
  const canAddPage = hasItems && pages < MAX_PAGES && !atLimit

  return (
    <div className="p-4">
      <h1 className="px-1 text-xl font-bold font-display">
        <span aria-hidden="true">🧾</span> 메뉴판 스캔
      </h1>
      <p className="mt-1 px-1 text-sm text-muted">바 메뉴판을 찍으면 내 취향에 맞는 한 잔을 골라드려요</p>
      {place && (
        <p className="mt-2 px-1 text-sm font-medium text-wine-700">
          <span aria-hidden="true">📍</span> {place.name}
        </p>
      )}

      {!hasItems && (
        <>
          <label className="mt-4 flex h-40 cursor-pointer flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-wine-300 bg-wine-50/50">
            <span className="text-4xl" aria-hidden="true">
              {busy ? '🔍' : '📸'}
            </span>
            <span className="text-sm font-medium text-wine-700">
              {busy ? '메뉴 읽는 중…' : '메뉴판 찍기 / 갤러리에서 선택'}
            </span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              aria-label="메뉴판 사진 선택"
              disabled={busy}
              className="hidden"
              onChange={(e) => pick(e, false)}
            />
          </label>
          <p className="mt-2 px-1 text-xs text-faint">메뉴판 사진만 AI 회사로 보내고, 내 기록은 보내지 않아요</p>
        </>
      )}

      {error && (
        <div className="mt-4 rounded-2xl bg-red-50 p-4 text-sm text-red-600">
          {error.message}
          {error.showSettingsLink && (
            <Link to="/settings/ai" className="mt-2 block font-medium underline">
              AI 키 설정 열기
            </Link>
          )}
        </div>
      )}

      {notice && <div className="mt-4 rounded-2xl bg-amber-50 p-4 text-sm text-amber-800">{notice}</div>}

      {hasItems && (
        <>
          <section className="mt-6" aria-labelledby="menu-picks">
            <h2 id="menu-picks" className="px-1 text-lg font-bold">
              <span aria-hidden="true">🎯</span> 오늘의 추천
            </h2>
            {taste.hasSignal && hasTonightRows && (
              <label className="mt-1 flex min-h-11 items-center gap-2 px-1 text-sm text-muted">
                <input
                  type="checkbox"
                  checked={includeTonight}
                  onChange={(e) => toggleTonight(e.target.checked)}
                  className="h-4 w-4 accent-wine-600"
                />
                오늘 마신 술도 추천에 넣기
              </label>
            )}
            {entries === null ? null : !taste.hasSignal ? (
              <div className="mt-2 rounded-2xl bg-surface-2 p-4 text-sm text-muted">
                아직 취향 정보가 없어요. 마신 술을 기록하거나 취향 테스트를 하면 골라드려요
                <div className="mt-2 flex gap-4 font-medium text-wine-700">
                  <Link to="/onboarding" className="underline">
                    취향 테스트
                  </Link>
                  <Link to="/cellar" className="underline">
                    셀러 기록
                  </Link>
                </div>
              </div>
            ) : picks.length === 0 ? (
              <p className="mt-2 rounded-2xl bg-surface-2 p-4 text-sm text-muted">
                {onlyTonightPickable
                  ? '오늘 마신 술을 빼고 나니 딱 맞는 술이 없어요. 위에서 체크하면 다시 넣을 수 있어요'
                  : '메뉴에서 취향에 딱 맞는 술을 찾지 못했어요. 아래 목록에서 골라보세요'}
              </p>
            ) : (
              <ul className="mt-2 space-y-3">
                {picks.map((r) => (
                  <PickCard key={r.index} row={r} onRecord={record} />
                ))}
              </ul>
            )}
          </section>

          <section className="mt-6" aria-labelledby="menu-all">
            <h2 id="menu-all" className="px-1 text-lg font-bold">
              메뉴 전체 ({rows.length})
            </h2>
            {GROUPS.map(({ kind, title }) => {
              const group = rows.filter((r) => r.item.kind === kind)
              if (group.length === 0) return null
              return (
                <div key={kind} className="mt-3">
                  <h3 className="px-1 text-xs font-bold text-muted">{title}</h3>
                  <ul className="mt-1 divide-y divide-line rounded-2xl bg-surface shadow-sm">
                    {group.map((r) => (
                      <li key={r.index} className="flex items-center gap-2 p-3">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{r.item.name_ko ?? r.item.name}</p>
                          <p className="flex items-center gap-2 text-xs text-muted">
                            {r.item.price_krw !== null && <span className="nums">{formatKrw(r.item.price_krw)}</span>}
                            {r.warn ? (
                              <span className="font-medium text-red-600">
                                ⚠ {r.drankTonight ? '오늘' : '전에'} ★{r.pastRating}
                              </span>
                            ) : (
                              r.drankTonight && <span className="font-medium text-wine-700">오늘 마셨어요</span>
                            )}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => record(r)}
                          className="shrink-0 rounded-xl border border-wine-300 px-3 py-1.5 text-xs font-medium text-wine-700"
                        >
                          이걸로 기록
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )
            })}
          </section>

          <div className="mt-6 flex gap-2">
            {canAddPage && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => nextInputRef.current?.click()}
                  className="flex-1 rounded-2xl bg-wine-600 py-3 text-sm font-bold text-white disabled:opacity-50"
                >
                  {busy ? (
                    '메뉴 읽는 중…'
                  ) : (
                    <>
                      <span aria-hidden="true">📷</span> 다음 페이지 추가
                    </>
                  )}
                </button>
                <input
                  ref={nextInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  aria-label="다음 페이지 사진 선택"
                  disabled={busy}
                  className="hidden"
                  onChange={(e) => pick(e, true)}
                />
              </>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={reset}
              className="flex-1 rounded-2xl border border-wine-300 py-3 text-sm font-medium text-wine-700 disabled:opacity-50"
            >
              다시 찍기
            </button>
          </div>
          {atLimit && (
            <p className="mt-3 px-1 text-xs text-muted">메뉴는 한 번에 {MENU_TOTAL_LIMIT}개까지 볼 수 있어요</p>
          )}
          <p className="mt-4 px-1 text-xs text-faint">
            AI가 읽은 결과라 이름·가격이 틀릴 수 있어요. 주문 전에 메뉴판을 확인하세요
          </p>
        </>
      )}
    </div>
  )
}
