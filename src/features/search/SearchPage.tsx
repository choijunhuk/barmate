import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import type { BeverageHit } from '../../lib/search'
import { beverageUrl, searchBeverages } from '../../lib/search'
import { Empty, ErrorState, ListSkeleton } from '../../components/ui/states'
import { useWineStore } from '../../stores/useWineStore'
import { useBarStore } from '../../stores/useBarStore'

const TYPES: { label: string; value: BeverageHit['kind'] | 'all' }[] = [
  { label: '전체', value: 'all' },
  { label: '와인', value: 'wine' },
  { label: '주류', value: 'spirit' },
  { label: '칵테일', value: 'cocktail' },
]

export default function SearchPage() {
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const type = params.get('type') ?? 'all'
  const [visibleCount, setVisibleCount] = useState(30)
  const wine = useWineStore()
  const bar = useBarStore()

  useEffect(() => {
    void wine.load()
    void bar.load()
  }, [wine, bar])

  const results = useMemo(() => {
    const hits = searchBeverages(query, wine.wines, bar.spirits, bar.cocktails, Infinity, bar.ingredients, bar.recipes)
    return type === 'all' ? hits : hits.filter((hit) => hit.kind === type)
  }, [query, type, wine.wines, bar.spirits, bar.cocktails, bar.ingredients, bar.recipes])

  function updateSearch(nextQuery: string, nextType = type) {
    const next = new URLSearchParams()
    if (nextQuery.trim()) next.set('q', nextQuery)
    if (nextType !== 'all') next.set('type', nextType)
    setVisibleCount(30)
    setParams(next, { replace: true })
  }

  if (!wine.loaded || !bar.loaded) {
    if (wine.error || bar.error) {
      return <ErrorState message={wine.error ?? bar.error ?? '검색 데이터를 불러오지 못했어요'} onRetry={() => { void wine.retry(); void bar.retry() }} />
    }
    return <ListSkeleton />
  }

  return (
    <div className="p-4">
      <h1 className="px-1 text-xl font-bold font-display">주류·칵테일 검색</h1>
      <label htmlFor="catalog-query" className="sr-only">이름 또는 재료 검색</label>
      <input
        id="catalog-query"
        type="search"
        value={query}
        onChange={(event) => updateSearch(event.target.value)}
        placeholder="이름, 생산지, 칵테일 재료 검색"
        className="mt-3 w-full rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-ink outline-none focus:border-wine-400"
      />
      <div className="mt-3 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="검색 종류">
        {TYPES.map((tab) => (
          <button
            key={tab.value}
            type="button"
            aria-pressed={type === tab.value}
            onClick={() => updateSearch(query, tab.value)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium ${type === tab.value ? 'bg-wine-600 text-white' : 'bg-surface-2 text-muted'}`}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {query.trim() ? (
        <>
          <p className="mt-4 px-1 text-sm text-muted" role="status">검색 결과 {results.length.toLocaleString('ko-KR')}건</p>
          {results.length === 0 ? (
            <Empty title="검색 결과가 없어요" hint="제품 이름이나 칵테일 재료로 다시 검색해 보세요" />
          ) : (
            <div className="mt-2 space-y-2">
              {results.slice(0, visibleCount).map((hit) => (
                <Link key={`${hit.kind}-${hit.id}`} to={beverageUrl(hit)} className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 shadow-sm">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-ink">{hit.name_ko}</span>
                    {hit.name_en !== hit.name_ko && <span className="block truncate text-xs text-muted">{hit.name_en}</span>}
                  </span>
                  <span className="shrink-0 text-xs text-faint">{hit.sub}</span>
                </Link>
              ))}
              {visibleCount < results.length && (
                <button type="button" onClick={() => setVisibleCount((count) => count + 30)} className="w-full rounded-2xl border border-line bg-surface px-4 py-3 text-sm font-semibold text-wine-700">
                  더 보기 · {Math.min(results.length - visibleCount, 30)}건
                </button>
              )}
            </div>
          )}
        </>
      ) : (
        <Empty title="찾고 싶은 술이나 칵테일을 검색해 보세요" hint="이름, 생산지, 칵테일 재료로 찾을 수 있어요" emoji="🔎" />
      )}
    </div>
  )
}
