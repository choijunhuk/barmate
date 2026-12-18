import { useEffect, useMemo, useState } from 'react'
import { Link, NavLink, Route, Routes } from 'react-router-dom'
import type { InventoryAmount } from '../../types'
import { matchAll } from '../../lib/canMake'
import { BAR_BASICS, BAR_BASIC_IDS, cocktailsUsingIngredient, expiringItems, newBottles } from '../../lib/bar'
import { aiAvailable, aiErrorView, scanShelf, type ShelfCandidate } from '../../lib/ai'
import { track } from '../../lib/analytics'
import { compressImage } from '../../lib/cellar'
import { Empty, ErrorState, Loading } from '../../components/ui/states'
import AiKeyRequired from '../../components/ui/AiKeyRequired'
import { useBarStore } from '../../stores/useBarStore'
import BackupPage from './BackupPage'
import CellarPage from '../cellar/CellarPage'
import BarExpansion from './BarExpansion'
import CocktailCard from '../cocktail/CocktailCard'
import { barNames, brandLabel } from '../../lib/barNames'
import { MENU_IMAGE } from '../../lib/ai/menu'
import { data } from '../../lib/data'
import BarAmountField from './BarAmountField'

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
          { to: 'backup', label: '백업' },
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
        <Route path="backup" element={<BackupPage />} />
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
  addItem: (ingredientId: string, label?: string) => Promise<void>
}) {
  const [busy, setBusy] = useState(false)
  const [candidates, setCandidates] = useState<ShelfCandidate[] | null>(null)
  const ingredients = useBarStore((s) => s.ingredients)
  const inventory = useBarStore((s) => s.inventory)
  const [selected, setSelected] = useState<string[]>([])
  const byId = new Map(ingredients.map((i) => [i.id, i]))
  const checked = newBottles(
    (candidates ?? []).map((c, i) => ({ id: selected[i] ?? '', label: brandLabel(c.detected_name, byId.get(selected[i] ?? '')) })),
    inventory,
  )
  const [error, setError] = useState<{ message: string; showSettingsLink: boolean } | null>(null)

  async function onFile(file: File) {
    setBusy(true)
    setError(null)
    try {
      // 900px 기본값이면 여러 병 라벨 글씨가 뭉개진다 — 라벨·메뉴판 스캔과 같은 해상도로
      const compressed = await compressImage(file, MENU_IMAGE)
      const r = await scanShelf(compressed)
      setCandidates(r.candidates)
      // 재료를 알아낸 병은 모두 미리 체크한다. 흐릿하게 읽은 병은 '확인 필요'로 표시만 한다
      setSelected(r.candidates.map((c) => c.matched_ingredient_id ?? ''))
    } catch (e) {
      setError(aiErrorView(e, '선반을 읽지 못했어요. 병 라벨이 보이게 다시 찍어주세요 📷'))
    } finally {
      setBusy(false)
    }
  }

  async function saveChecked() {
    setBusy(true)
    setError(null)
    try {
      for (const bottle of checked) await addItem(bottle.id, bottle.label)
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
          <p className="text-sm font-bold">인식된 병 {candidates.length}개 · 재료 확인</p>
          <p className="mt-1 text-xs text-muted">병 이름 그대로 등록돼요. 잘못 읽은 재료만 바꿔 주세요. 이미 가진 병은 다시 등록하지 않아요.</p>
          {candidates.map((c, i) => (
            <label key={i} className="mt-3 block text-sm">
              {c.detected_name}
              {c.confidence === 'low' && <span className="ml-2 text-xs text-amber-700">확인 필요</span>}
              <select className="mt-1 min-h-11 w-full rounded-xl bg-surface-2 px-2 text-ink"
                value={selected[i] ?? ''}
                onChange={(e) => setSelected(selected.map((v, index) => index === i ? e.target.value : v))}>
                <option value="">등록 안 함 · 직접 선택</option>
                {ingredients.map((item) => (
                  <option key={item.id} value={item.id}>{item.name_ko}{inventory.some((entry) => entry.ingredient_id === item.id) ? ' (보유 중)' : ''}</option>
                ))}
              </select>
            </label>
          ))}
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
              disabled={busy || checked.length === 0}
              className="min-h-11 rounded-xl bg-wine-700 py-2 text-sm font-bold text-white disabled:opacity-40"
            >
              {checked.length}개 등록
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
  const [adding, setAdding] = useState(false)
  const [addFailed, setAddFailed] = useState(false)

  async function register(id: string, label = '') {
    setAdding(true)
    setAddFailed(false)
    try {
      await bar.addItem(id, label)
      setQuery('')
    } catch {
      setAddFailed(true)
    } finally {
      setAdding(false)
    }
  }

  async function toggleBasic(id: string, owned: boolean) {
    setAdding(true)
    setAddFailed(false)
    try {
      if (!owned) await bar.addItem(id)
      else for (const item of bar.inventory.filter((i) => i.ingredient_id === id)) await bar.removeItem(item.id)
    } catch {
      setAddFailed(true)
    } finally {
      setAdding(false)
    }
  }

  useEffect(() => {
    void bar.load()
  }, [bar])

  const ownedIds = useMemo(
    () => new Set(bar.inventory.map((i) => i.ingredient_id)),
    [bar.inventory],
  )
  const names = useMemo(() => barNames(bar.ingredients, bar.spirits), [bar.ingredients, bar.spirits])
  const ingredientById = useMemo(
    () => new Map(bar.ingredients.map((i) => [i.id, i])),
    [bar.ingredients],
  )
  const searchResults = names.search(query).slice(0, 8).map((r) => ({ ...r, ing: ingredientById.get(r.id)! }))
  // 브랜드로 찾은 줄은 그 브랜드 병이 있을 때만, 재료로 찾은 줄은 그 재료 병이 하나라도 있으면 보유 중
  const ownsResult = (r: { id: string; label: string | null }) => !r.label || BAR_BASIC_IDS.has(r.id)
    ? ownedIds.has(r.id)
    : bar.inventory.some((i) => i.ingredient_id === r.id && i.label === r.label)
  const bottles = bar.inventory.filter((i) => !BAR_BASIC_IDS.has(i.ingredient_id))

  const matches = useMemo(
    () => (bar.loaded ? matchAll(bar.canMakeContext(), true) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bar.loaded, bar.inventory, bar.cocktails],
  )
  const ready = matches.filter((m) => m.status === 'ready' || m.status === 'emergency')
  const oneMore = matches.filter((m) => m.status === 'one_more').slice(0, 5)

  const expiring = useMemo(
    () => expiringItems(bar.inventory, bar.ingredients, new Date()),
    [bar.inventory, bar.ingredients],
  )
  if (!bar.loaded && bar.error) return <ErrorState message={bar.error} onRetry={() => void bar.retry()} />
  if (!bar.loaded) return <Loading />

  return (
    <div className="mt-4">
      <input
        value={query}
        disabled={adding}
        onChange={(e) => { setQuery(e.target.value); setAddFailed(false) }}
        placeholder="보유 재료 추가 (예: 깔루아, 진, 토닉워터)"
        className="w-full rounded-2xl border border-line bg-surface px-4 py-3 text-sm outline-none focus:border-wine-400"
      />
      {searchResults.map((r) => (
        <button
          key={r.id}
          disabled={adding || ownsResult(r)}
          type="button"
          onClick={() => void register(r.id, r.label ?? '')}
          className="mt-1 flex w-full items-center justify-between rounded-xl bg-surface px-4 py-2.5 text-left text-sm shadow-sm"
        >
          <span>
            {r.label ?? r.ing.name_ko} <span className="text-xs text-faint">{r.label ? r.ing.name_ko : r.ing.name_en}</span>
          </span>
          <span className="font-bold text-wine-600">{ownsResult(r) ? '보유 중' : '+ 추가'}</span>
        </button>
      ))}

      {addFailed && <p role="alert" className="mt-2 text-sm text-muted">재료를 저장하지 못했어요. 다시 시도해 주세요.</p>}
      {query.trim() && !searchResults.length && (
        <p className="mt-2 px-1 text-sm text-muted">주종이나 재료명으로 다시 검색하거나 <Link className="underline" to={`/search?type=spirit&q=${encodeURIComponent(query.trim())}`}>제품을 찾아 직접 분류하세요</Link>.</p>
      )}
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

      <section className="mt-4" aria-label="기본 재료">
        <h2 className="px-1 text-sm font-bold text-ink">
          기본 재료 <span className="text-xs font-normal text-muted">있는 것만 눌러 두세요</span>
        </h2>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {BAR_BASICS.filter((b) => ingredientById.has(b.id)).map((b) => {
            const on = ownedIds.has(b.id)
            return (
              <button
                key={b.id}
                type="button"
                aria-pressed={on}
                disabled={adding}
                onClick={() => void toggleBasic(b.id, on)}
                className={`min-h-9 rounded-full px-3 text-sm ${on ? 'bg-wine-600 font-semibold text-white' : 'bg-surface-2 text-muted'}`}
              >
                {on && '✓ '}{b.label}
              </button>
            )
          })}
        </div>
      </section>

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
          보유 병 {bottles.length}개
        </h2>
        {bottles.length === 0 ? (
          <Empty
            emoji="🧉"
            title="가진 술을 2병만 등록해보세요"
            hint="지금 만들 수 있는 칵테일이 바로 나타나요"
          />
        ) : (
          <div className="mt-2 space-y-1.5">
            {bottles.map((item) => {
              const ing = ingredientById.get(item.ingredient_id)
              return (
                <div key={item.id} className="rounded-2xl bg-surface p-3 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <p className="min-w-0 truncate text-sm font-semibold">
                      {item.label || (ing?.name_ko ?? item.ingredient_id)}
                      {item.label && ing && <span className="ml-1.5 text-xs font-normal text-faint">{ing.name_ko}</span>}
                    </p>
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
                  {data.mode === 'local' && (
                    <BarAmountField key={item.id} item={item}
                      save={(id, amount) => bar.updateItem(id, { remaining_ml: amount })} />
                  )}
                </div>
              )
            })}
          </div>
        )}
      </section>

      <BarExpansion matches={matches} />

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
