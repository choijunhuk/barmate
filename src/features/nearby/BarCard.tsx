import { BAR_KIND_LABEL, isKakaoPlaceUrl } from '../../lib/barPlace'
import { isRevisit } from '../../lib/barVisits'
import { formatDistance } from '../../lib/geo'
import type { BarListItem } from './barList'

interface Props {
  item: BarListItem
  selected: boolean
  showVisitDrinks: boolean
  onRecordVisit: (item: BarListItem) => void
  onScanMenu: (item: BarListItem) => void
}

export default function BarCard({ item, selected, showVisitDrinks, onRecordVisit, onScanMenu }: Props) {
  const { place, phone, visit } = item
  return (
    <div
      id={`bar-${item.id}`}
      className={`rounded-2xl bg-surface p-4 shadow-sm ${selected ? 'ring-2 ring-wine-500' : ''}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold">
            {place.name}
            <span className="ml-1.5 text-[11px] font-normal text-faint">{BAR_KIND_LABEL[place.kind]}</span>
          </p>
          <p className="mt-0.5 truncate text-xs text-muted">{place.address}</p>
          {phone && <p className="mt-0.5 text-xs text-faint">{phone}</p>}
        </div>
        <span className="shrink-0 text-sm font-bold text-wine-700">{formatDistance(item.distanceM / 1000)}</span>
      </div>

      {visit && (
        <div className="mt-2">
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
              isRevisit(visit) ? 'bg-amber-50 text-amber-800' : 'bg-surface-2 text-muted'
            }`}
          >
            {isRevisit(visit) ? '⭐ 또 가고 싶은 곳' : '가본 곳'} ★{visit.avgRating.toFixed(1)}
          </span>
          {showVisitDrinks && visit.drinks.length > 0 && (
            <p className="mt-1 text-xs text-muted">
              내 기록: {visit.drinks.map((d) => `${d.name} ★${d.rating}`).join(', ')}
            </p>
          )}
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {isKakaoPlaceUrl(place.place_url) && (
          <a
            href={place.place_url}
            target="_blank"
            rel="noreferrer"
            className="rounded-full border border-line px-3 py-1.5 text-xs font-medium text-ink"
          >
            카카오맵에서 보기
          </a>
        )}
        <button
          type="button"
          onClick={() => onRecordVisit(item)}
          className="rounded-full border border-transparent bg-wine-700 px-3 py-1.5 text-xs font-medium text-white"
        >
          여기서 마셨어요
        </button>
        <button
          type="button"
          onClick={() => onScanMenu(item)}
          className="rounded-full border border-line px-3 py-1.5 text-xs font-medium text-ink"
        >
          메뉴판 보고 고르기
        </button>
      </div>
    </div>
  )
}
