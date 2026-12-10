import { Link } from 'react-router-dom'
import type { Wine } from '../../types'
import BeverageImage from './BeverageImage'

export const TYPE_LABEL: Record<Wine['type'], string> = {
  red: '레드',
  white: '화이트',
  sparkling: '스파클링',
  dessert: '디저트',
  rose: '로제',
}

export const TYPE_COLOR: Record<Wine['type'], string> = {
  red: 'bg-wine-100 text-wine-800',
  white: 'bg-amber-50 text-amber-700',
  sparkling: 'bg-sky-50 text-sky-700',
  dessert: 'bg-orange-50 text-orange-700',
  rose: 'bg-pink-50 text-pink-700',
}

export function formatKrw(n: number): string {
  return `${n.toLocaleString('ko-KR')}원`
}

export default function WineCard({ wine, reason }: { wine: Wine; reason?: string }) {
  return (
    <Link
      to={`/wine/${wine.id}`}
      className="block rounded-2xl border border-line bg-surface p-4 shadow-sm transition active:scale-[0.99]"
    >
      <div className="flex items-start gap-3">
        <BeverageImage
          id={wine.id}
          kind="wine"
          category={wine.type}
          name={wine.name_ko}
          abv={wine.abv}
          imageUrl={wine.image_url}
          className="h-14 w-14 shrink-0"
        />
        <div className="flex min-w-0 flex-1 items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${TYPE_COLOR[wine.type]}`}>
                {TYPE_LABEL[wine.type]}
              </span>
              {wine.beginner_friendly && (
                <span className="rounded-full bg-green-50 px-2 py-0.5 text-[11px] font-medium text-green-700">
                  입문 추천
                </span>
              )}
            </div>
            <h3 className="mt-1.5 truncate font-semibold">{wine.name_ko}</h3>
            <p className="truncate text-xs text-faint">{wine.name_en}</p>
          </div>
          <div className="shrink-0 text-right">
            <p className="nums font-bold text-wine-700">{wine.avg_price_krw == null ? '시세 미집계' : formatKrw(wine.avg_price_krw)}</p>
            {wine.avg_price_krw != null && <p className="text-[10px] text-faint">대략 시세</p>}
          </div>
        </div>
      </div>
      <p className="mt-2 line-clamp-2 text-sm text-muted">{wine.description_ko}</p>
      {reason && (
        <p className="mt-2 rounded-lg bg-wine-50 px-3 py-2 text-xs text-wine-800">💡 {reason}</p>
      )}
      {(wine.sweetness != null || wine.body != null) && (
        <div className="mt-2 flex gap-3 text-[11px] text-faint">
          {wine.sweetness != null && <span>단맛 {'●'.repeat(wine.sweetness)}{'○'.repeat(5 - wine.sweetness)}</span>}
          {wine.body != null && <span>바디 {'●'.repeat(wine.body)}{'○'.repeat(5 - wine.body)}</span>}
        </div>
      )}
    </Link>
  )
}
