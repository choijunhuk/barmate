import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Spirit, SpiritCategory } from '../../types'
import { SPIRIT_CATEGORY_LABEL } from '../../lib/spirit'
import { searchScore } from '../../lib/search'
import { formatKrw } from '../../components/ui/WineCard'
import { Empty, ErrorState, ListSkeleton } from '../../components/ui/states'
import { useBarStore } from '../../stores/useBarStore'
import BeverageImage from '../../components/ui/BeverageImage'

const styles = ['맥주', '사케', '쇼추', '사이더', '바이주', '메스칼', '피스코', '카샤사'] as const
type Tab = SpiritCategory | 'all' | typeof styles[number]
const CATEGORY_TABS: { label: string; value: Tab }[] = [
  { label: '전체', value: 'all' },
  { label: '위스키', value: 'whisky' },
  { label: '진', value: 'gin' },
  { label: '럼', value: 'rum' },
  { label: '보드카', value: 'vodka' },
  { label: '데킬라', value: 'tequila' },
  { label: '리큐르', value: 'liqueur' },
  { label: '브랜디', value: 'brandy' },
  { label: '소주', value: 'soju_premium' },
  { label: '전통주', value: 'traditional' },
  ...styles.map((value) => ({ label: value, value })),
  { label: '기타', value: 'other' },
]

export function SpiritCard({ spirit }: { spirit: Spirit }) {
  return (
    <Link
      to={`/spirit/${spirit.id}`}
      className="block rounded-2xl border border-line bg-surface p-4 shadow-sm transition active:scale-[0.99]"
    >
      <div className="flex items-start gap-3">
        <BeverageImage
          id={spirit.id}
          kind="spirit"
          category={spirit.category}
          name={spirit.name_ko}
          abv={spirit.abv}
          imageUrl={spirit.image_url}
          className="h-14 w-14 shrink-0"
        />
        <div className="flex min-w-0 flex-1 items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
              {SPIRIT_CATEGORY_LABEL[spirit.category]}
              {spirit.subcategory && ` · ${spirit.subcategory.replace('_', ' ')}`}
            </span>
            {spirit.beginner_friendly && (
              <span className="rounded-full bg-green-50 px-2 py-0.5 text-[11px] font-medium text-green-700">
                입문 추천
              </span>
            )}
            {(spirit.peat_level ?? 0) >= 3 && (
              <span className="rounded-full bg-gray-800 px-2 py-0.5 text-[11px] font-medium text-white">
                🔥 피트
              </span>
            )}
          </div>
          <h3 className="mt-1.5 truncate font-semibold">{spirit.name_ko}</h3>
          <p className="truncate text-xs text-faint">
            {spirit.name_en !== spirit.name_ko && `${spirit.name_en} · `}{spirit.abv}%
            {spirit.volume_ml != null && ` · ${spirit.volume_ml}ml`}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="nums font-bold text-wine-700">{spirit.avg_price_krw == null ? '시세 미집계' : formatKrw(spirit.avg_price_krw)}</p>
          {spirit.avg_price_krw != null && <p className="text-[10px] text-faint">대략 시세</p>}
        </div>
        </div>
      </div>
      <p className="mt-2 line-clamp-2 text-sm text-muted">{spirit.description_ko}</p>
      <p className="mt-1.5 text-[11px] text-faint">{spirit.flavor_notes.join(' · ')}</p>
    </Link>
  )
}

export default function SpiritsPage() {
  const bar = useBarStore()
  const [tab, setTab] = useState<Tab>('all')
  const [query, setQuery] = useState('')
  const [visibleCount, setVisibleCount] = useState(30)

  useEffect(() => {
    void bar.load()
  }, [bar])

  const list = useMemo(() => {
    const pool = tab === 'all' ? bar.spirits : bar.spirits.filter((spirit) => spirit.category === tab || spirit.subcategory === tab)
    return pool
      .map((spirit) => ({
        spirit,
        score: query.trim() ? searchScore(query, spirit.name_ko, spirit.name_en,
          `${spirit.country} ${spirit.region} ${spirit.subcategory} ${SPIRIT_CATEGORY_LABEL[spirit.category]}`) : 0,
      }))
      .filter((item) => item.score !== null)
      .sort((a, b) =>
        (a.score ?? 9) - (b.score ?? 9) ||
        (a.spirit.avg_price_krw ?? Infinity) - (b.spirit.avg_price_krw ?? Infinity) ||
        a.spirit.name_ko.localeCompare(b.spirit.name_ko, 'ko'),
      )
      .map((item) => item.spirit)
  }, [bar.spirits, tab, query])

  if (!bar.loaded) {
    return bar.error
      ? <ErrorState message={bar.error} onRetry={() => { void bar.retry() }} />
      : <ListSkeleton />
  }

  return (
    <div className="p-4">
      <h1 className="px-1 text-xl font-bold font-display">🥃 스피릿</h1>
      <label htmlFor="spirit-search" className="sr-only">주류 검색</label>
      <input
        id="spirit-search"
        type="search"
        value={query}
        onChange={(event) => { setQuery(event.target.value); setVisibleCount(30) }}
        placeholder="주류 이름·생산지 검색"
        className="mt-3 w-full rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-ink outline-none focus:border-wine-400"
      />
      <div className="mt-3 flex flex-wrap gap-1.5 pb-1" role="group" aria-label="주류 종류">
        {CATEGORY_TABS.filter((t) => t.value === 'all' || bar.spirits.some((s) => s.category === t.value || s.subcategory === t.value)).map((t) => (
          <button
            key={t.value}
            type="button"
            aria-pressed={tab === t.value}
            onClick={() => { setTab(t.value); setVisibleCount(30) }}
            className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-medium ${
              tab === t.value ? 'bg-wine-600 text-white' : 'bg-surface-2 text-muted'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <Link
        to="/guide/roadmap"
        className="mt-3 block rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800"
      >
        🗺️ 위스키 처음이라면? 입문 로드맵 보기 →
      </Link>
      <p className="mt-4 px-1 text-sm text-muted" role="status">{list.length.toLocaleString('ko-KR')}종</p>
      <div className="mt-2 space-y-3">
        {list.length === 0 ? (
          <Empty title={query ? '검색 결과가 없어요' : '이 카테고리엔 아직 없어요'} />
        ) : (
          list.slice(0, visibleCount).map((s) => <SpiritCard key={s.id} spirit={s} />)
        )}
      </div>
      {visibleCount < list.length && (
        <button type="button" onClick={() => setVisibleCount((count) => count + 30)} className="mt-4 w-full rounded-2xl border border-line bg-surface px-4 py-3 text-sm font-semibold text-wine-700">
          더 보기 · {Math.min(list.length - visibleCount, 30)}종
        </button>
      )}
      <p className="mt-6 text-center text-[11px] text-faint">
        시세는 참고용이며 매장별로 다를 수 있어요
      </p>
    </div>
  )
}
