import { useEffect, useMemo, useState } from 'react'
import { Link, NavLink, Route, Routes } from 'react-router-dom'
import type { InventoryAmount } from '../../types'
import { matchAll } from '../../lib/canMake'
import { cocktailsUsingIngredient, expiringItems } from '../../lib/bar'
import { aiAvailable, aiErrorView, scanShelf, type ShelfCandidate } from '../../lib/ai'
import { track } from '../../lib/analytics'
import { compressImage } from '../../lib/cellar'
import { Empty, ErrorState, Loading } from '../../components/ui/states'
import AiKeyRequired from '../../components/ui/AiKeyRequired'
import { useBarStore } from '../../stores/useBarStore'
import CellarPage from '../cellar/CellarPage'
import CocktailCard from '../cocktail/CocktailCard'

const AMOUNT_LABEL: Record<InventoryAmount, string> = {
  full: '가득',
  half: '절반',
  low: '바닥',
}

export default function MyBarPage() {
  return (
    <div className="p-4">
      <h1 className="px-1 text-xl font-bold font-display">🧰 내 바</h1>
      <nav className="mt-3 flex gap-2">
        {[
          { to: '', label: '인벤토리', end: true },
          { to: 'diary', label: '다이어리' },
        ].map((t) => (
          <NavLink
            key={t.label}
            to={t.to}
            end={t.end}
            className={({ isActive }) =>
              `rounded-full px-4 py-1.5 text-sm font-medium ${
                isActive ? 'bg-wine-600 text-white' : 'bg-surface-2 text-muted'
              }`
            }
          >
            {t.label}
          </NavLink>
        ))}
      </nav>
      <Routes>
        <Route index element={<Inventory />} />
        <Route path="diary/*" element={<CellarPage />} />
      </Routes>
    </div>
  )
}

function todayStr(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// 선반 사진 한 장 → 병 인식 → 사용자가 체크 확인 후 일괄 등록 (오인식 수정 필수 플로우)
function ShelfScan({
  onDone,
  addItem,
}: {
  onDone: () => void
  addItem: (ingredientId: string) => Promise<void>
}) {
  const [busy, setBusy] = useState(false)
  const [candidates, setCandidates] = useState<ShelfCandidate[] | null>(null)
  const [checked, setChecked] = useState<Set<string>>(new Set())
  const [error, setError] = useState<{ message: string; showSettingsLink: boolean } | null>(null)

  async function onFile(file: File) {
    setBusy(true)
    setError(null)
    try {
      const compressed = await compressImage(file)
      const r = await scanShelf(compressed)
      setCandidates(r.candidates)
      // 매칭된 것만 기본 체크 (오인식은 사용자가 해제)
      setChecked(
        new Set(
          r.candidates
            .filter((c) => c.matched_ingredient_id && c.confidence !== 'low')
            .map((c) => c.matched_ingredient_id!),
        ),
      )
    } catch (e) {
      setError(aiErrorView(e, '선반을 읽지 못했어요. 병 라벨이 보이게 다시 찍어주세요 📷'))
    } finally {
      setBusy(false)
    }
  }

  async function saveChecked() {
    setError(null)
    try {
      for (const id of checked) await addItem(id)
      setCandidates(null)
      onDone()
    } catch (e) {
      setError({
        message: e instanceof Error ? e.message : '등록하지 못했어요. 다시 시도해주세요',
        showSettingsLink: false,
      })
    }
  }

  return (
    <div className="mt-3">
      <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-wine-300 bg-wine-50/50 py-3 text-sm font-medium text-wine-700">
        {busy ? '📷 선반 읽는 중…' : '📷 선반 사진으로 한 번에 등록'}
        <input
          type="file"
          accept="image/*"
          capture="environment"
          disabled={busy}
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void onFile(f)
          }}
        />
      </label>
      {error && (
        <p className="mt-2 text-xs text-red-500">
          {error.message}
          {error.showSettingsLink && (
            <Link to="/settings/ai" className="ml-1 font-medium underline">
              AI 키 설정 열기
            </Link>
          )}
        </p>
      )}

      {candidates && (
        <div className="mt-2 rounded-2xl border border-wine-100 bg-surface p-4">
          <p className="text-sm font-bold">인식된 병 {candidates.length}개 — 맞는 것만 체크하세요</p>
          <div className="mt-2 space-y-1.5">
            {candidates.map((c, i) => (
              <label key={i} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  disabled={!c.matched_ingredient_id}
                  checked={c.matched_ingredient_id ? checked.has(c.matched_ingredient_id) : false}
                  onChange={(e) => {
                    if (!c.matched_ingredient_id) return
                    const next = new Set(checked)
                    if (e.target.checked) next.add(c.matched_ingredient_id)
                    else next.delete(c.matched_ingredient_id)
                    setChecked(next)
                  }}
                />
                <span className={c.matched_ingredient_id ? '' : 'text-faint'}>
                  {c.detected_name}
                  {c.matched_name && c.matched_name !== c.detected_name && (
                    <span className="text-xs text-faint"> → {c.matched_name}(으)로 등록</span>
                  )}
                  {!c.matched_ingredient_id && (
                    <span className="text-[10px]"> — 재료 목록에 없음 (검색으로 직접 추가)</span>
                  )}
                  {c.confidence === 'low' && (
                    <span className="ml-1 text-[10px] text-amber-600">확실하지 않음</span>
                  )}
                </span>
              </label>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setCandidates(null)}
              className="rounded-xl border border-line py-2 text-sm text-muted"
            >
              취소
            </button>
            <button
              type="button"
              onClick={() => void saveChecked()}
              disabled={checked.size === 0}
              className="min-h-11 rounded-xl bg-wine-700 py-2 text-sm font-bold text-white disabled:opacity-40"
            >
              {checked.size}개 등록
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function Inventory() {
  const bar = useBarStore()
  useEffect(() => { track('canmake_view') }, [])
  const [query, setQuery] = useState('')

  useEffect(() => {
    void bar.load()
  }, [bar])

  const ownedIds = useMemo(
    () => new Set(bar.inventory.map((i) => i.ingredient_id)),
    [bar.inventory],
  )
  const searchResults = useMemo(() => {
    const q = query.trim()
    if (!q) return []
    return bar.ingredients
      .filter((i) => !ownedIds.has(i.id) && (i.name_ko.includes(q) || i.name_en.toLowerCase().includes(q.toLowerCase())))
      .slice(0, 6)
  }, [query, bar.ingredients, ownedIds])

  const matches = useMemo(
    () => (bar.loaded ? matchAll(bar.canMakeContext()) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bar.loaded, bar.inventory, bar.cocktails],
  )
  const ready = matches.filter((m) => m.status === 'ready' || m.status === 'emergency')
  const oneMore = matches.filter((m) => m.status === 'one_more').slice(0, 5)

  const expiring = useMemo(
    () => expiringItems(bar.inventory, bar.ingredients, new Date()),
    [bar.inventory, bar.ingredients],
  )
  const ingredientById = useMemo(
    () => new Map(bar.ingredients.map((i) => [i.id, i])),
    [bar.ingredients],
  )

  if (!bar.loaded && bar.error) return <ErrorState message={bar.error} onRetry={() => void bar.retry()} />
  if (!bar.loaded) return <Loading />

  return (
    <div className="mt-4">
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="보유 재료 추가 (예: 진, 토닉워터)"
        className="w-full rounded-2xl border border-line bg-surface px-4 py-3 text-sm outline-none focus:border-wine-400"
      />
      {searchResults.map((i) => (
        <button
          key={i.id}
          type="button"
          onClick={() => {
            void bar.addItem(i.id)
            setQuery('')
          }}
          className="mt-1 flex w-full items-center justify-between rounded-xl bg-surface px-4 py-2.5 text-left text-sm shadow-sm"
        >
          <span>
            {i.name_ko} <span className="text-xs text-faint">{i.name_en}</span>
          </span>
          <span className="font-bold text-wine-600">+ 추가</span>
        </button>
      ))}

      {aiAvailable() ? (
        <ShelfScan onDone={() => void bar.refreshInventory()} addItem={bar.addItem} />
      ) : (
        <div className="mt-3">
          <AiKeyRequired
            title="선반 사진으로 한 번에 등록"
            description="AI 키를 등록하면 선반 사진 한 장으로 재료를 등록할 수 있어요"
          />
        </div>
      )}

      {expiring.length > 0 && (
        <section className="mt-4 rounded-2xl bg-red-50 p-4">
          <h2 className="text-sm font-bold text-red-700">⏰ 소모 임박</h2>
          {expiring.slice(0, 2).map(({ item, ingredient, daysLeft }) => {
            const useIn = cocktailsUsingIngredient(ingredient.id, bar.recipes, bar.cocktails)
            return (
              <div key={item.id} className="mt-2 text-sm text-red-800">
                <b>{ingredient.name_ko}</b>{' '}
                {daysLeft < 0 ? '기한 지남' : daysLeft === 0 ? '오늘까지' : `D-${daysLeft}`}
                {useIn.length > 0 && (
                  <span className="text-xs">
                    {' '}
                    — 상하기 전에{' '}
                    {useIn.slice(0, 2).map((c, i2) => (
                      <span key={c.id}>
                        {i2 > 0 && ', '}
                        <Link to={`/cocktail/${c.id}`} className="font-medium underline">
                          {c.name_ko}
                        </Link>
                      </span>
                    ))}{' '}
                    어때요?
                  </span>
                )}
              </div>
            )
          })}
        </section>
      )}

      <section className="mt-4">
        <h2 className="px-1 text-base font-bold text-ink">
          보유 재료 {bar.inventory.length}개
        </h2>
        {bar.inventory.length === 0 ? (
          <Empty
            emoji="🧉"
            title="재료를 2개만 등록해보세요"
            hint="지금 만들 수 있는 칵테일이 바로 나타나요"
          />
        ) : (
          <div className="mt-2 space-y-1.5">
            {bar.inventory.map((item) => {
              const ing = ingredientById.get(item.ingredient_id)
              return (
                <div key={item.id} className="rounded-2xl bg-surface p-3 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <p className="min-w-0 truncate text-sm font-semibold">{ing?.name_ko ?? item.ingredient_id}</p>
                    <button
                      type="button"
                      onClick={() => void bar.removeItem(item.id)}
                      className="shrink-0 text-xs text-faint"
                    >
                      삭제
                    </button>
                  </div>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    {(Object.keys(AMOUNT_LABEL) as InventoryAmount[]).map((a) => (
                      <button
                        key={a}
                        type="button"
                        onClick={() => void bar.updateItem(item.id, { amount_left: a })}
                        className={`min-h-8 rounded-full px-3 py-1 text-[11px] ${
                          item.amount_left === a
                            ? 'bg-wine-600 font-bold text-white'
                            : 'bg-surface-2 text-faint'
                        }`}
                      >
                        {AMOUNT_LABEL[a]}
                      </button>
                    ))}
                    {item.opened_at ? (
                      <span className="ml-auto text-[11px] text-faint">
                        {item.opened_at} 오픈
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void bar.updateItem(item.id, { opened_at: todayStr() })}
                        className="ml-auto rounded-full border border-wine-200 px-2.5 py-0.5 text-[11px] text-wine-700"
                      >
                        🍾 오늘 오픈
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {ready.length > 0 && (
        <section className="mt-5">
          <h2 className="px-1 text-sm font-bold text-wine-700">
            🍸 지금 만들 수 있는 칵테일 {ready.length}개
          </h2>
          <div className="mt-2 space-y-3">
            {ready.map((m) => (
              <CocktailCard key={m.cocktail.id} match={m} />
            ))}
          </div>
        </section>
      )}

      {oneMore.length > 0 && (
        <section className="mt-5">
          <h2 className="px-1 text-sm font-bold text-muted">🛒 1개만 더 사면</h2>
          <div className="mt-2 space-y-3">
            {oneMore.map((m) => (
              <CocktailCard key={m.cocktail.id} match={m} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
