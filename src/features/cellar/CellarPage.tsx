import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import type { BarPlace, CellarEntry, Cocktail, Spirit, Wine } from '../../types'
import { data } from '../../lib/data'
import { compressImage, entryDisplayName, learnTasteFromCellar, openDaysLeft } from '../../lib/cellar'
import { spiritMonthsLeft } from '../../lib/spirit'
import { isBarPlace, isKakaoPlaceUrl } from '../../lib/barPlace'
import { parseAddDrink } from '../../lib/addDrink'
import type { AddDrink } from '../../lib/addDrink'
import { track } from '../../lib/analytics'
import { useBarStore } from '../../stores/useBarStore'
import { Empty, ErrorState, Loading } from '../../components/ui/states'
import { TYPE_LABEL } from '../../components/ui/WineCard'
import { useWineStore } from '../../stores/useWineStore'
import { useProfileStore } from '../../stores/useProfileStore'
import CellarStatsPage from './CellarStatsPage'
import PlaceField from './PlaceField'
import { clearDraft, draftKey, draftPhoto, latestDraftKey, photoFile, readDraft, saveDraft } from './reviewDraft'

function todayStr(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export default function CellarPage() {
  return (
    <Routes>
      <Route index element={<CellarList />} />
      <Route path="stats" element={<CellarStatsPage />} />
    </Routes>
  )
}

function CellarList() {
  const [entries, setEntries] = useState<CellarEntry[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [params, setParams] = useSearchParams()
  const addWineId = params.get('add')
  const location = useLocation()
  const navigate = useNavigate()
  // /bars의 '여기서 마셨어요'가 넘긴 장소. 형식이 맞을 때만 쓴다.
  const [initialPlace, setInitialPlace] = useState<BarPlace | null>(() => {
    const candidate = (location.state as { addPlace?: unknown } | null)?.addPlace
    return isBarPlace(candidate) ? candidate : null
  })
  // 메뉴판 스캔에서 고른 술. 형식이 맞을 때만 쓴다.
  const [initialDrink, setInitialDrink] = useState<AddDrink | null>(() =>
    parseAddDrink((location.state as { addDrink?: unknown } | null)?.addDrink),
  )
  const hadPlaceState = useRef(
    (['addPlace', 'addDrink'] as const).some(
      (k) => (location.state as Record<string, unknown> | null)?.[k] !== undefined,
    ),
  )
  const [resumeKey, setResumeKey] = useState(() => latestDraftKey())
  const [showForm, setShowForm] = useState(
    Boolean(addWineId) || Boolean(initialPlace) || Boolean(initialDrink),
  )
  const { wines, load: loadWines } = useWineStore()
  const { spirits, cocktails, load: loadBar } = useBarStore()
  const { profile, save: saveProfile, load: loadProfile } = useProfileStore()

  const refresh = useCallback(
    () =>
      data
        .listCellarEntries()
        .then(setEntries)
        .catch((e) => setLoadError(e instanceof Error ? e.message : '기록을 불러오지 못했어요')),
    [],
  )

  // 새로고침·뒤로가기에서 미리 채운 폼이 다시 열리지 않도록 state를 한 번 비운다
  useEffect(() => {
    if (hadPlaceState.current) {
      navigate(location.pathname + location.search, { replace: true, state: null })
    }
    // 마운트 시 한 번만 실행
  }, [])

  useEffect(() => {
    void loadWines()
    void loadBar()
    void loadProfile()
    void refresh()
  }, [loadWines, loadBar, loadProfile, refresh])

  const wineById = useMemo(() => new Map(wines.map((w) => [w.id, w])), [wines])
  const spiritById = useMemo(() => new Map(spirits.map((s) => [s.id, s])), [spirits])
  const cocktailById = useMemo(() => new Map(cocktails.map((c) => [c.id, c])), [cocktails])

  // 기록 변경 시 취향 자동 학습 (4점+ 와인 평균과 7:3 블렌딩)
  async function relearn(updated: CellarEntry[]) {
    if (profile?.onboarding_completed) {
      const learned = learnTasteFromCellar(profile, updated, wines)
      if (JSON.stringify(learned) !== JSON.stringify(profile)) await saveProfile(learned)
    }
  }

  async function markOpened(entry: CellarEntry) {
    await data.updateCellarEntry(entry.id, { opened_at: todayStr() })
    await refresh()
  }

  async function remove(entry: CellarEntry) {
    await data.deleteCellarEntry(entry.id)
    await refresh()
  }

  if (!entries && loadError)
    return (
      <ErrorState
        message={loadError}
        onRetry={() => {
          setLoadError(null)
          void refresh()
        }}
      />
    )
  if (!entries) return <Loading />

  return (
    <div className="p-4">
      <div className="flex items-center justify-between px-1">
        <h1 className="text-xl font-bold font-display">셀러 다이어리</h1>
        <Link to="/cellar/stats" className="text-sm font-medium text-wine-600">
          📊 통계
        </Link>
      </div>
      <p className="mt-1 px-1 text-sm text-muted">마신 술을 기록하면 추천이 똑똑해져요</p>

      <button
        type="button"
        onClick={() => { setResumeKey(null); setShowForm(true) }}
        className="mt-3 w-full rounded-2xl bg-wine-600 py-3 font-bold text-white"
      >
        + 오늘 마신 술 기록
      </button>

      {!showForm && resumeKey && readDraft(resumeKey) && (
        <button type="button" className="mt-2 min-h-11 w-full rounded-xl border border-line text-sm" onClick={() => setShowForm(true)}>
          작성 중인 기록 이어 쓰기
        </button>
      )}
      {showForm && (
        <EntryForm
          wines={wines}
          spirits={spirits}
          cocktails={cocktails}
          initialWineId={addWineId}
          initialPlace={initialPlace}
          initialDrink={initialDrink}
          resumeKey={resumeKey}
          onDone={async () => {
            setShowForm(false)
            setResumeKey(latestDraftKey())
            setInitialPlace(null)
            setInitialDrink(null)
            setParams({})
            const updated = await data.listCellarEntries()
            setEntries(updated)
            await relearn(updated)
          }}
          onCancel={() => {
            setResumeKey(latestDraftKey())
            setShowForm(false)
            setInitialPlace(null)
            setInitialDrink(null)
            setParams({})
          }}
        />
      )}

      <div className="mt-4 space-y-3">
        {entries.length === 0 ? (
          <Empty
            emoji="📔"
            title="아직 기록이 없어요"
            hint="첫 잔을 기록하면 취향 학습이 시작돼요"
          />
        ) : (
          entries.map((e) => {
            const wine = e.wine_id ? (wineById.get(e.wine_id) ?? null) : null
            const spirit = e.spirit_id ? (spiritById.get(e.spirit_id) ?? null) : null
            const cocktail = e.cocktail_id ? (cocktailById.get(e.cocktail_id) ?? null) : null
            const displayName = entryDisplayName(e, wineById, spiritById, cocktailById)
            const typeLabel = wine
              ? TYPE_LABEL[wine.type]
              : spirit
                ? '스피릿'
                : cocktail
                  ? '칵테일'
                  : null
            // 오픈 타이머: 와인과 막걸리 같은 일 단위 스피릿은 D-day, 나머지 스피릿은 월 단위 (E4 게이트)
            const dday = openDaysLeft(e, wine ?? spirit, new Date())
            const monthsLeft =
              spirit && spirit.open_shelf_life_days == null ? spiritMonthsLeft(e.opened_at, spirit, new Date()) : null
            return (
              <div key={e.id} className="rounded-2xl bg-surface p-4 shadow-sm">
                <div className="flex items-start gap-3">
                  {e.photo_url && (
                    <img
                      src={e.photo_url}
                      alt=""
                      className="h-16 w-16 shrink-0 rounded-xl object-cover"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold">
                        {displayName}
                        {typeLabel && (
                          <span className="ml-1.5 text-[11px] font-normal text-faint">
                            {typeLabel}
                          </span>
                        )}
                      </p>
                      <span className="shrink-0 text-sm text-amber-500">
                        {'★'.repeat(e.rating)}
                        <span className="text-faint">{'★'.repeat(5 - e.rating)}</span>
                      </span>
                    </div>
                    {e.one_liner && <p className="mt-1 text-sm text-muted">{e.one_liner}</p>}
                    {typeof e.place?.name === 'string' && e.place.name !== '' && (
                      <p className="mt-1 text-xs text-muted">
                        {isKakaoPlaceUrl(e.place.place_url) ? (
                          <a
                            href={e.place.place_url}
                            target="_blank"
                            rel="noreferrer"
                            className="underline"
                          >
                            📍 {e.place.name}
                          </a>
                        ) : (
                          <span>📍 {e.place.name}</span>
                        )}
                      </p>
                    )}
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-faint">
                      <span>{e.drank_at}</span>
                      {e.tags.map((t) => (
                        <span key={t} className="rounded-full bg-surface-2 px-2 py-0.5">
                          #{t}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-2">
                  {e.opened_at === null ? (
                    (wine || spirit) && (
                      <button
                        type="button"
                        onClick={() => markOpened(e)}
                        className="rounded-full border border-wine-200 px-3 py-1 text-xs font-medium text-wine-700"
                      >
                        🍾 오늘 땄어요
                      </button>
                    )
                  ) : monthsLeft !== null ? (
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold ${
                        monthsLeft < 0
                          ? 'bg-surface-2 text-faint'
                          : monthsLeft <= 1
                            ? 'bg-amber-50 text-amber-600'
                            : 'bg-green-50 text-green-700'
                      }`}
                    >
                      {monthsLeft < 0
                        ? '권장 기한 지남'
                        : monthsLeft === 0
                          ? '이번 달까지 권장'
                          : `${monthsLeft}개월 남음`}
                    </span>
                  ) : dday !== null ? (
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold ${
                        dday < 0
                          ? 'bg-surface-2 text-faint'
                          : dday <= 1
                            ? 'bg-red-50 text-red-600'
                            : 'bg-green-50 text-green-700'
                      }`}
                    >
                      {dday < 0 ? '마감 지남' : dday === 0 ? '오늘까지!' : `D-${dday}`}
                    </span>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => remove(e)}
                    className="ml-auto text-xs text-faint"
                    aria-label="기록 삭제"
                  >
                    삭제
                  </button>
                </div>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}

type BeverageSelection =
  | { kind: 'wine'; id: string; name: string }
  | { kind: 'spirit'; id: string; name: string }
  | { kind: 'cocktail'; id: string; name: string }

function EntryForm({
  wines,
  spirits,
  cocktails,
  initialWineId,
  initialPlace,
  initialDrink,
  resumeKey,
  onDone,
  onCancel,
}: {
  wines: Wine[]
  spirits: Spirit[]
  cocktails: Cocktail[]
  initialWineId: string | null
  initialPlace: BarPlace | null
  initialDrink: AddDrink | null
  resumeKey: string | null
  onDone: () => Promise<void>
  onCancel: () => void
}) {
  const [key] = useState(() => initialDrink ? draftKey(`${initialDrink.kind ?? 'custom'}:${initialDrink.id ?? initialDrink.name}`) :
    initialWineId ? draftKey(`wine:${initialWineId}`) : initialPlace ? draftKey(`place:${initialPlace.kakao_id}`) : resumeKey ?? draftKey('manual:' + crypto.randomUUID()))
  const [draft] = useState(() => readDraft(key))
  const [wineQuery, setWineQuery] = useState('')
  const initialWine = initialWineId ? wines.find((w) => w.id === initialWineId) : null
  const [selection, setSelection] = useState<BeverageSelection | null>(
    initialWine ? { kind: 'wine', id: initialWine.id, name: initialWine.name_ko } : draft?.selection ?? null,
  )
  // 이름만 온 술은 처음부터 직접 입력 칸에 넣는다
  const [customName, setCustomName] = useState(
    initialDrink && !(initialDrink.kind && initialDrink.id) ? initialDrink.name : draft?.customName ?? '',
  )
  const [rating, setRating] = useState(draft?.rating ?? 4)
  const [oneLiner, setOneLiner] = useState(draft?.oneLiner ?? '')
  const [tags, setTags] = useState(draft?.tags ?? '')
  const [photo, setPhoto] = useState<File | null>(() => {
    try { return initialDrink?.photo ?? (draft?.photo && photoFile(draft.photo)) ?? null } catch { return null }
  })
  const [place, setPlace] = useState<BarPlace | null>(initialPlace ?? draft?.place ?? null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const [draftError, setDraftError] = useState(false)
  const [preview, setPreview] = useState(() => photo && !initialDrink?.photo && draft?.photo
    ? { file: photo, data: draft.photo } : null)
  useEffect(() => {
    if (!photo || preview?.file === photo) return
    let alive = true
    async function prepare(file: File) {
      const compressed = await compressImage(file, { maxEdge: 480, quality: 0.65 })
      if (compressed.size > 750_000) return
      const saved = await draftPhoto(new File([compressed], file.name, { type: 'image/jpeg' }))
      if (alive && saved) setPreview({ file, data: saved })
    }
    void prepare(photo).catch(() => {}) // 사진 처리와 무관하게 텍스트는 바로 저장한다.
    return () => { alive = false }
  }, [photo, preview])

  useEffect(() => {
    if (!selection && !customName && !oneLiner && !tags && !photo && !place && rating === 4) {
      clearDraft(key)
      return
    }
    const state = { selection, customName, rating, oneLiner, tags, place }
    const image = preview?.file === photo ? preview?.data : undefined
    const saved = saveDraft(key, { ...state, photo: image }) || (image && saveDraft(key, state))
    setDraftError(!saved)
  }, [key, selection, customName, rating, oneLiner, tags, photo, place, preview])

  // kind+id로 온 술: 그 종류 목록이 도착하면 한 번만 적용한다.
  // 사용자가 이미 고르거나 입력했다면 덮어쓰지 않는다.
  const drinkApplied = useRef(false)
  useEffect(() => {
    if (drinkApplied.current || !initialDrink?.kind || !initialDrink.id) return
    if (selection !== null || customName !== '') {
      drinkApplied.current = true
      return
    }
    const { kind, id, name } = initialDrink
    const list = kind === 'wine' ? wines : kind === 'spirit' ? spirits : cocktails
    const found = list.find((d) => d.id === id)
    if (found) {
      setSelection({ kind, id: found.id, name: found.name_ko })
    } else if (list.length > 0) {
      setCustomName(name)
    } else {
      return // 목록이 아직 비어 있으면 기다린다
    }
    drinkApplied.current = true
  }, [initialDrink, selection, customName, wines, spirits, cocktails])

  // 와인·스피릿·칵테일 통합 검색
  const matches: BeverageSelection[] = wineQuery.trim()
    ? [
        ...wines
          .filter((w) => w.name_ko.includes(wineQuery) || w.id.includes(wineQuery))
          .map((w) => ({ kind: 'wine' as const, id: w.id, name: w.name_ko })),
        ...spirits
          .filter((s) => s.name_ko.includes(wineQuery) || s.id.includes(wineQuery))
          .map((s) => ({ kind: 'spirit' as const, id: s.id, name: s.name_ko })),
        ...cocktails
          .filter((c) => c.name_ko.includes(wineQuery) || c.id.includes(wineQuery))
          .map((c) => ({ kind: 'cocktail' as const, id: c.id, name: c.name_ko })),
      ].slice(0, 6)
    : []

  async function submit() {
    if (!selection && !customName.trim()) {
      setError('술을 선택하거나 이름을 직접 입력해주세요')
      return
    }
    setSaving(true)
    setError(null)
    try {
      let photoUrl: string | null = null
      if (photo) {
        const compressed = await compressImage(photo)
        photoUrl = await data.uploadPhoto(compressed)
      }
      await data.addCellarEntry({
        wine_id: selection?.kind === 'wine' ? selection.id : null,
        spirit_id: selection?.kind === 'spirit' ? selection.id : null,
        cocktail_id: selection?.kind === 'cocktail' ? selection.id : null,
        custom_wine_name: selection ? null : customName.trim(),
        rating,
        one_liner: oneLiner.trim(),
        photo_url: photoUrl,
        drank_at: todayStr(),
        opened_at: null,
        tags: tags
          .split(/[,\s]+/)
          .map((t) => t.replace(/^#/, '').trim())
          .filter(Boolean),
        ...(place ? { place } : {}),
      })
      clearDraft(key)
      if (place) track('bars_record_visit', { kind: place.kind })
      await onDone()
    } catch (e) {
      setError(e instanceof Error ? e.message : '저장에 실패했어요')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mt-3 rounded-2xl border border-wine-100 bg-wine-50/50 p-4">
      {selection ? (
        <div className="flex items-center justify-between rounded-xl bg-surface p-3">
          <span className="text-sm font-semibold">
            {selection.name}
            <span className="ml-1.5 text-[11px] font-normal text-faint">
              {selection.kind === 'wine' ? '와인' : selection.kind === 'spirit' ? '스피릿' : '칵테일'}
            </span>
          </span>
          <button type="button" onClick={() => setSelection(null)} className="text-xs text-faint">
            변경
          </button>
        </div>
      ) : (
        <>
          <input
            value={wineQuery}
            onChange={(e) => setWineQuery(e.target.value)}
            placeholder="와인·위스키·칵테일 검색 (예: 몬테스, 하이볼)"
            className="w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm"
          />
          {matches.map((m) => (
            <button
              key={`${m.kind}-${m.id}`}
              type="button"
              onClick={() => {
                setSelection(m)
                setWineQuery('')
              }}
              className="mt-1 flex w-full items-center justify-between rounded-lg bg-surface px-3 py-2 text-left text-sm"
            >
              <span>{m.name}</span>
              <span className="text-[10px] text-faint">
                {m.kind === 'wine' ? '🍷 와인' : m.kind === 'spirit' ? '🥃 스피릿' : '🍸 칵테일'}
              </span>
            </button>
          ))}
          <input
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            placeholder="목록에 없으면 직접 입력"
            className="mt-2 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm"
          />
        </>
      )}

      <div className="mt-3 flex items-center gap-1" role="radiogroup" aria-label="별점">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setRating(n)}
            className={`text-2xl transition active:scale-125 ${n <= rating ? 'text-amber-400' : 'text-faint'}`}
            aria-label={`${n}점`}
          >
            ★
          </button>
        ))}
      </div>

      <input
        value={oneLiner}
        onChange={(e) => setOneLiner(e.target.value)}
        placeholder="한줄평 (예: 삼겹살이랑 최고)"
        className="mt-2 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm"
      />
      <input
        value={tags}
        onChange={(e) => setTags(e.target.value)}
        placeholder="태그 (쉼표 구분: 데일리, 선물용)"
        className="mt-2 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm"
      />
      <label className="mt-2 block text-xs text-muted">
        📷 사진 (5MB 이하)
        <input
          type="file"
          accept="image/*"
          onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
          className="mt-1 block w-full text-xs"
        />
      </label>
      {photo && <div className="mt-1 flex items-center gap-2 text-xs text-muted">
        <span>선택된 사진 · {photo.name}</span>
        <button type="button" onClick={() => setPhoto(null)} className="underline">사진 지우기</button>
      </div>}

      <PlaceField value={place} onChange={setPlace} />

      {error && <p className="mt-2 text-xs text-red-500">{error}</p>}
      {draftError && <p role="alert" className="mt-2 text-xs text-red-500">임시 저장에 실패했어요. 이 탭을 닫기 전에 기록을 완료해 주세요.</p>}
      <p className="mt-2 text-xs text-muted">작성 중인 내용은 이 브라우저에 30일간 임시 저장돼요. 사진은 저장 공간에 따라 다시 골라야 할 수 있어요.</p>
      <button type="button" className="mt-2 min-h-11 text-xs underline" onClick={() => {
        clearDraft(key)
        setSelection(null)
        setCustomName('')
        setRating(4)
        setOneLiner('')
        setTags('')
        setPhoto(null)
        setPlace(null)
        onCancel()
      }}>초안 버리기</button>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-line bg-surface py-2.5 text-sm text-muted"
        >
          취소
        </button>
        <button
          type="button"
          onClick={submit}
          disabled={saving}
          className="rounded-xl bg-wine-600 py-2.5 text-sm font-bold text-white disabled:opacity-50"
        >
          {saving ? '저장 중…' : '기록하기'}
        </button>
      </div>
    </div>
  )
}
