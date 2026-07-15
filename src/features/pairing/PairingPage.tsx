import { useEffect, useMemo, useState } from 'react'
import { track } from '../../lib/analytics'
import { Link, useSearchParams } from 'react-router-dom'
import { findPairingsForFood, listFoodCategories, listFoodNames } from '../../lib/pairing'
import { TYPE_LABEL } from '../../components/ui/WineCard'
import WineCard from '../../components/ui/WineCard'
import { Empty, Loading } from '../../components/ui/states'
import { useWineStore } from '../../stores/useWineStore'

export const QUICK_FOODS = ['치킨', '피자', '족발', '마라탕'] as const

export default function PairingPage() {
  useEffect(() => { track('pairing_view') }, [])
  const { wines, pairings, loaded, load } = useWineStore()
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const [input, setInput] = useState(query)

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    setInput(query)
  }, [query])

  const result = useMemo(
    () => findPairingsForFood(pairings, wines, query),
    [pairings, wines, query],
  )
  const categories = useMemo(() => listFoodCategories(pairings), [pairings])
  const foodNames = useMemo(() => listFoodNames(pairings), [pairings])

  const suggestions = useMemo(() => {
    const t = input.trim()
    if (!t || t === query) return []
    return foodNames.filter((f) => f.includes(t)).slice(0, 6)
  }, [input, query, foodNames])

  if (!loaded) return <Loading />

  function search(q: string) {
    setParams(q ? { q } : {})
  }

  return (
    <div className="p-4">
      <h1 className="px-1 text-xl font-bold font-display">음식 ↔ 와인 페어링</h1>

      <form
        className="mt-3"
        onSubmit={(e) => {
          e.preventDefault()
          search(input.trim())
        }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="오늘 먹는 음식 검색 (예: 삼겹살)"
          className="w-full rounded-2xl border border-line bg-surface px-4 py-3 text-sm outline-none focus:border-wine-400"
        />
      </form>
      {suggestions.length > 0 && (
        <div className="mt-1 overflow-hidden rounded-xl border border-line bg-surface shadow-sm">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => search(s)}
              className="block w-full px-4 py-2.5 text-left text-sm hover:bg-wine-50"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-1.5">
        {categories.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => search(c)}
            className={`rounded-full px-3 py-1.5 text-xs font-medium ${
              query === c ? 'bg-wine-600 text-white' : 'bg-surface-2 text-muted'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {!query && (
        <Empty
          emoji="🍽️"
          title="음식을 검색하거나 카테고리를 골라보세요"
          hint="삼겹살, 치킨, 회, 떡볶이…"
        />
      )}

      {query && result.specific.length === 0 && result.category.length === 0 && (
        <Empty title={`"${query}" 페어링을 아직 몰라요`} hint="카테고리로 검색해보세요" />
      )}

      {result.specific.length > 0 && (
        <section className="mt-5">
          <h2 className="px-1 text-sm font-bold text-wine-700">🎯 이 와인이 딱이에요</h2>
          <div className="mt-2 space-y-3">
            {result.specific.map(({ pairing, wine }) => (
              <div key={pairing.id}>
                <WineCard wine={wine} reason={pairing.reason_ko} />
                <Link
                  to={`/stores?wine=${wine.id}`}
                  className="mt-1.5 block rounded-xl border border-wine-200 py-2 text-center text-xs font-medium text-wine-700"
                >
                  📍 이 와인 근처 어디서 사?
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      {result.category.length > 0 && (
        <section className="mt-6">
          <h2 className="px-1 text-sm font-bold text-muted">이 계열이 무난해요</h2>
          <div className="mt-2 space-y-2">
            {result.category.map((p) => (
              <Link
                key={p.id}
                to={`/recommend`}
                className="block rounded-2xl bg-surface-2 p-4"
              >
                <p className="font-semibold">
                  {p.wine_type ? TYPE_LABEL[p.wine_type] : ''} 전반{' '}
                  <span className="text-xs font-normal text-faint">
                    궁합 {'★'.repeat(p.match_score)}
                  </span>
                </p>
                <p className="mt-1 text-sm text-muted">{p.reason_ko}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
