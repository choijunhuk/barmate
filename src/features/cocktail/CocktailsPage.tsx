import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { SpiritCategory } from '../../types'
import { matchAll } from '../../lib/canMake'
import { Empty, ListSkeleton } from '../../components/ui/states'
import { useBarStore } from '../../stores/useBarStore'
import CocktailCard from './CocktailCard'

const BASE_TABS: { label: string; value: SpiritCategory | 'all' | 'easy' }[] = [
  { label: '전체', value: 'all' },
  { label: '초간단', value: 'easy' },
  { label: '위스키', value: 'whisky' },
  { label: '진', value: 'gin' },
  { label: '럼', value: 'rum' },
  { label: '보드카', value: 'vodka' },
  { label: '데킬라', value: 'tequila' },
]

export default function CocktailsPage() {
  const bar = useBarStore()
  const [tab, setTab] = useState<SpiritCategory | 'all' | 'easy'>('all')

  useEffect(() => {
    void bar.load()
  }, [bar])

  const matchByCocktail = useMemo(() => {
    if (!bar.loaded) return new Map<string, ReturnType<typeof matchAll>[number]>()
    return new Map(matchAll(bar.canMakeContext(), true).map((m) => [m.cocktail.id, m]))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bar.loaded, bar.inventory, bar.cocktails])

  const pantryIds = useMemo(
    () => new Set(bar.ingredients.filter((i) => i.is_pantry_item).map((i) => i.id)),
    [bar.ingredients],
  )
  const requiredCount = useMemo(() => {
    const map = new Map<string, number>()
    for (const r of bar.recipes) {
      if (r.is_optional || pantryIds.has(r.ingredient_id)) continue
      map.set(r.cocktail_id, (map.get(r.cocktail_id) ?? 0) + 1)
    }
    return map
  }, [bar.recipes, pantryIds])

  const list = useMemo(() => {
    let pool = bar.cocktails
    if (tab === 'easy') pool = pool.filter((c) => (requiredCount.get(c.id) ?? 99) <= 3)
    else if (tab !== 'all') pool = pool.filter((c) => c.base_spirit_category === tab)
    // 만들 수 있는 것 먼저
    const rank = (id: string) => {
      const s = matchByCocktail.get(id)?.status
      return s === 'ready' ? 0 : s === 'emergency' ? 1 : s === 'one_more' ? 2 : 3
    }
    return [...pool].sort((a, b) => rank(a.id) - rank(b.id) || a.difficulty - b.difficulty)
  }, [bar.cocktails, tab, requiredCount, matchByCocktail])

  if (!bar.loaded) return <ListSkeleton />

  return (
    <div className="p-4">
      <h1 className="px-1 text-xl font-bold font-display">🍸 칵테일</h1>
      <Link
        to="/bar"
        className="mt-3 block rounded-2xl bg-wine-50 px-4 py-3 text-sm text-wine-800"
      >
        🧰 내 바에 재료를 등록하면 <b>만들 수 있는 순서</b>로 정렬돼요 →
      </Link>

      <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
        {BASE_TABS.map((t) => (
          <button
            key={t.value}
            type="button"
            onClick={() => setTab(t.value)}
            className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium ${
              tab === t.value ? 'bg-wine-600 text-white' : 'bg-surface-2 text-muted'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-4 space-y-3">
        {list.length === 0 ? (
          <Empty title="이 카테고리엔 아직 칵테일이 없어요" />
        ) : (
          list.map((c) => {
            const m = matchByCocktail.get(c.id)
            return (
              <CocktailCard
                key={c.id}
                cocktail={c}
                match={m && m.status !== 'missing_many' ? m : undefined}
              />
            )
          })
        )}
      </div>
    </div>
  )
}
