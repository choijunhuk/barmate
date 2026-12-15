import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { SpiritCategory } from '../../types'
import { matchAll } from '../../lib/canMake'
import { searchScore } from '../../lib/search'
import { Empty, ErrorState, ListSkeleton } from '../../components/ui/states'
import { useBarStore } from '../../stores/useBarStore'
import CocktailCard from './CocktailCard'

const BASE_TABS: { label: string; value: SpiritCategory | 'all' | 'easy' | 'zero' }[] = [
  { label: '전체', value: 'all' },
  { label: '무알코올', value: 'zero' },
  { label: '초간단', value: 'easy' },
  { label: '위스키', value: 'whisky' },
  { label: '진', value: 'gin' },
  { label: '럼', value: 'rum' },
  { label: '보드카', value: 'vodka' },
  { label: '데킬라', value: 'tequila' },
  { label: '리큐르', value: 'liqueur' },
  { label: '브랜디', value: 'brandy' },
  { label: '소주', value: 'soju_premium' },
  { label: '전통주', value: 'traditional' },
  { label: '기타', value: 'other' },
]

export default function CocktailsPage() {
  const bar = useBarStore()
  const [tab, setTab] = useState<SpiritCategory | 'all' | 'easy' | 'zero'>('all')
  const [query, setQuery] = useState('')
  const [visibleCount, setVisibleCount] = useState(30)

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
  const recipeNames = useMemo(() => {
    const names = new Map(bar.ingredients.map((ingredient) => [ingredient.id, `${ingredient.name_ko} ${ingredient.name_en}`]))
    const byCocktail = new Map<string, string[]>()
    for (const recipe of bar.recipes) {
      const name = names.get(recipe.ingredient_id)
      if (!name) continue
      const entries = byCocktail.get(recipe.cocktail_id) ?? []
      entries.push(name)
      byCocktail.set(recipe.cocktail_id, entries)
    }
    return byCocktail
  }, [bar.ingredients, bar.recipes])

  const list = useMemo(() => {
    let pool = bar.cocktails
    if (tab === 'easy') pool = pool.filter((c) => (requiredCount.get(c.id) ?? 99) <= 3)
    else if (tab === 'zero') pool = pool.filter((c) => c.abv_estimate === 0)
    else if (tab !== 'all') pool = pool.filter((c) => c.base_spirit_category === tab)
    // 만들 수 있는 것 먼저
    const rank = (id: string) => {
      const s = matchByCocktail.get(id)?.status
      return s === 'ready' ? 0 : s === 'emergency' ? 1 : s === 'one_more' ? 2 : 3
    }
    return pool
      .map((cocktail) => ({
        cocktail,
        score: query.trim() ? searchScore(query, cocktail.name_ko, cocktail.name_en, recipeNames.get(cocktail.id)?.join(' ') ?? '') : 0,
      }))
      .filter((item) => item.score !== null)
      .sort((a, b) =>
        (a.score ?? 9) - (b.score ?? 9) ||
        rank(a.cocktail.id) - rank(b.cocktail.id) ||
        a.cocktail.difficulty - b.cocktail.difficulty ||
        a.cocktail.name_ko.localeCompare(b.cocktail.name_ko, 'ko'),
      )
      .map((item) => item.cocktail)
  }, [bar.cocktails, tab, query, recipeNames, requiredCount, matchByCocktail])

  if (!bar.loaded) {
    return bar.error
      ? <ErrorState message={bar.error} onRetry={() => { void bar.retry() }} />
      : <ListSkeleton />
  }

  return (
    <div className="p-4">
      <h1 className="px-1 text-xl font-bold font-display">🍸 칵테일</h1>
      <label htmlFor="cocktail-search" className="sr-only">칵테일 검색</label>
      <input
        id="cocktail-search"
        type="search"
        value={query}
        onChange={(event) => { setQuery(event.target.value); setVisibleCount(30) }}
        placeholder="칵테일 이름·재료 검색"
        className="mt-3 w-full rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-ink outline-none focus:border-wine-400"
      />
      <Link
        to="/bar"
        className="mt-3 block rounded-2xl bg-wine-50 px-4 py-3 text-sm text-wine-800"
      >
        🧰 내 바에 재료를 등록하면 <b>만들 수 있는 순서</b>로 정렬돼요 →
      </Link>

      <div className="mt-3 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="칵테일 종류">
        {BASE_TABS.filter((t) => t.value === 'all' || t.value === 'easy' || t.value === 'zero' || bar.cocktails.some((c) => c.base_spirit_category === t.value)).map((t) => (
          <button
            key={t.value}
            type="button"
            aria-pressed={tab === t.value}
            onClick={() => { setTab(t.value); setVisibleCount(30) }}
            className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium ${
              tab === t.value ? 'bg-wine-600 text-white' : 'bg-surface-2 text-muted'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <p className="mt-3 px-1 text-sm text-muted" role="status">{list.length.toLocaleString('ko-KR')}종</p>

      <div className="mt-2 space-y-3">
        {list.length === 0 ? (
          <Empty title={query ? '검색 결과가 없어요' : '이 카테고리엔 아직 칵테일이 없어요'} />
        ) : (
          list.slice(0, visibleCount).map((c) => {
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
      {visibleCount < list.length && (
        <button type="button" onClick={() => setVisibleCount((count) => count + 30)} className="mt-4 w-full rounded-2xl border border-line bg-surface px-4 py-3 text-sm font-semibold text-wine-700">
          더 보기 · {Math.min(list.length - visibleCount, 30)}종
        </button>
      )}
    </div>
  )
}
