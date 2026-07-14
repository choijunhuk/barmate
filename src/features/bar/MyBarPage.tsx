import { useEffect, useMemo, useState } from 'react'
import { Link, NavLink, Route, Routes } from 'react-router-dom'
import type { InventoryAmount } from '../../types'
import { matchAll } from '../../lib/canMake'
import { cocktailsUsingIngredient, expiringItems } from '../../lib/bar'
import { Empty, Loading } from '../../components/ui/states'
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
      <h1 className="px-1 text-xl font-bold">🧰 내 바</h1>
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
                isActive ? 'bg-wine-600 text-white' : 'bg-gray-100 text-gray-500'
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

function Inventory() {
  const bar = useBarStore()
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

  if (!bar.loaded) return <Loading />

  return (
    <div className="mt-4">
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="보유 재료 추가 (예: 진, 토닉워터)"
        className="w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-wine-400"
      />
      {searchResults.map((i) => (
        <button
          key={i.id}
          type="button"
          onClick={() => {
            void bar.addItem(i.id)
            setQuery('')
          }}
          className="mt-1 flex w-full items-center justify-between rounded-xl bg-white px-4 py-2.5 text-left text-sm shadow-sm"
        >
          <span>
            {i.name_ko} <span className="text-xs text-gray-400">{i.name_en}</span>
          </span>
          <span className="font-bold text-wine-600">+ 추가</span>
        </button>
      ))}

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
        <h2 className="px-1 text-sm font-bold text-gray-700">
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
                <div key={item.id} className="rounded-2xl bg-white p-3 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <p className="min-w-0 truncate text-sm font-semibold">{ing?.name_ko ?? item.ingredient_id}</p>
                    <button
                      type="button"
                      onClick={() => void bar.removeItem(item.id)}
                      className="shrink-0 text-xs text-gray-300"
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
                        className={`rounded-full px-2.5 py-0.5 text-[11px] ${
                          item.amount_left === a
                            ? 'bg-wine-600 font-bold text-white'
                            : 'bg-gray-100 text-gray-400'
                        }`}
                      >
                        {AMOUNT_LABEL[a]}
                      </button>
                    ))}
                    {item.opened_at ? (
                      <span className="ml-auto text-[11px] text-gray-400">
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
          <h2 className="px-1 text-sm font-bold text-gray-600">🛒 1개만 더 사면</h2>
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
