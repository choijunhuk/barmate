import { usePersonalPhotos } from '../../stores/usePersonalPhotos'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { labelPhoto } from '../../lib/labelPhoto'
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
  const [showLabels, setShowLabels] = useState(false)
  const personal = usePersonalPhotos()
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

  const photos = useMemo(() => {
    if (query.trim()) return []
    const cards = [
      ...wine.wines.map((item) => ({ kind: 'wine' as const, item })),
      ...bar.spirits.map((item) => ({ kind: 'spirit' as const, item })),
      ...bar.cocktails.map((item) => ({ kind: 'cocktail' as const, item })),
    ]
    return cards.flatMap(({ kind, item }) => {
      if (type !== 'all' && type !== kind) return []
      const photo = showLabels && !item.image_url ? labelPhoto(kind, item.id) : undefined
      const url = showLabels ? photo?.url : personal[kind + ':' + item.id] ?? item.image_url
      return url ? [{ kind, item, url, credit: photo?.credit }] : []
    })
  }, [query, type, wine.wines, bar.spirits, bar.cocktails, showLabels, personal])

  function updateSearch(nextQuery: string, nextType = type) {
    const next = new URLSearchParams()
    if (nextQuery.trim()) next.set('q', nextQuery)
    if (nextType !== 'all') next.set('type', nextType)
    if (nextQuery.trim()) setShowLabels(false)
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
        <section className="mt-4">
            <label className="mb-3 flex min-h-11 items-center gap-2 rounded-xl bg-surface-2 px-3 py-2 text-sm">
              <input type="checkbox" checked={showLabels} onChange={(event) => { setShowLabels(event.target.checked); setVisibleCount(30) }} />
              <span>외부 사진만 보기
                <span className="block text-xs text-muted">선택하면 사진 제공 사이트에 연결돼요.</span>
              </span>
            </label>
          <h2 className="mb-3 font-bold text-ink">{showLabels ? '외부 사진' : '사진으로 둘러보기'} · {photos.length}종</h2>
          {!photos.length && <Empty title="아직 등록된 사진이 없어요" hint="이름으로 검색하면 사진이 없는 술도 찾을 수 있어요" />}
          <div className="grid grid-cols-2 gap-3">
            {photos.slice(0, visibleCount).map(({ kind, item, url, credit }) => (
              <Link key={kind + item.id} to={`/${kind}/${item.id}`} className="overflow-hidden rounded-2xl border border-line bg-surface">
                <div className="relative grid h-40 place-items-center bg-surface-2">
                  <img referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.hidden = true }} src={url} alt="" loading="lazy" className={`peer h-40 w-full ${kind === 'cocktail' ? 'object-cover' : 'object-contain'}`} />
                  <span className="hidden text-xs text-muted peer-[[hidden]]:block">사진을 불러오지 못했어요</span>
                </div>
                <span className="block px-3 py-2 text-sm font-semibold text-ink">{item.name_ko}</span>
                {credit && <span className="block break-words px-3 pb-2 text-xs text-muted">사진 · {credit}</span>}
              </Link>
            ))}
          </div>
          {visibleCount < photos.length && (
            <button type="button" className="mt-3 min-h-11 w-full rounded-xl border border-line text-sm" onClick={() => setVisibleCount((n) => n + 30)}>사진 더 보기</button>
          )}
        </section>
      )}
    </div>
  )
}
