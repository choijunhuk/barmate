import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Spirit, SpiritCategory } from '../../types'
import { formatKrw } from '../../components/ui/WineCard'
import { Empty, ListSkeleton } from '../../components/ui/states'
import { useBarStore } from '../../stores/useBarStore'
import BeverageImage from '../../components/ui/BeverageImage'

const CATEGORY_TABS: { label: string; value: SpiritCategory | 'all' }[] = [
  { label: '전체', value: 'all' },
  { label: '위스키', value: 'whisky' },
  { label: '진', value: 'gin' },
  { label: '럼', value: 'rum' },
  { label: '보드카', value: 'vodka' },
  { label: '데킬라', value: 'tequila' },
  { label: '리큐르', value: 'liqueur' },
]

export const SPIRIT_CATEGORY_LABEL: Record<SpiritCategory, string> = {
  whisky: '위스키',
  gin: '진',
  rum: '럼',
  vodka: '보드카',
  tequila: '데킬라',
  liqueur: '리큐르',
  brandy: '브랜디',
  soju_premium: '프리미엄 소주',
  other: '기타',
}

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
            {spirit.peat_level >= 3 && (
              <span className="rounded-full bg-gray-800 px-2 py-0.5 text-[11px] font-medium text-white">
                🔥 피트
              </span>
            )}
          </div>
          <h3 className="mt-1.5 truncate font-semibold">{spirit.name_ko}</h3>
          <p className="truncate text-xs text-faint">
            {spirit.name_en} · {spirit.abv}%
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="nums font-bold text-wine-700">{formatKrw(spirit.avg_price_krw)}</p>
          <p className="text-[10px] text-faint">대략 시세</p>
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
  const [tab, setTab] = useState<SpiritCategory | 'all'>('all')

  useEffect(() => {
    void bar.load()
  }, [bar])

  const list = useMemo(() => {
    const pool = tab === 'all' ? bar.spirits : bar.spirits.filter((s) => s.category === tab)
    return [...pool].sort((a, b) => a.avg_price_krw - b.avg_price_krw)
  }, [bar.spirits, tab])

  if (!bar.loaded) return <ListSkeleton />

  return (
    <div className="p-4">
      <h1 className="px-1 text-xl font-bold font-display">🥃 스피릿</h1>
      <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
        {CATEGORY_TABS.map((t) => (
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
      <Link
        to="/guide/roadmap"
        className="mt-3 block rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800"
      >
        🗺️ 위스키 처음이라면? 입문 로드맵 보기 →
      </Link>
      <div className="mt-4 space-y-3">
        {list.length === 0 ? (
          <Empty title="이 카테고리엔 아직 없어요" />
        ) : (
          list.map((s) => <SpiritCard key={s.id} spirit={s} />)
        )}
      </div>
      <p className="mt-6 text-center text-[11px] text-faint">
        시세는 참고용이며 매장별로 다를 수 있어요
      </p>
    </div>
  )
}
