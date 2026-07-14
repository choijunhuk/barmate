import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import type { PriceRecord, Wine } from '../../types'
import { data } from '../../lib/data'
import { findFoodsForWine } from '../../lib/pairing'
import { CHANNEL_LABEL, latestByChannel, priceHistory } from '../../lib/price'
import { TYPE_LABEL, TYPE_COLOR, formatKrw } from '../../components/ui/WineCard'
import { Empty, ErrorState, Loading } from '../../components/ui/states'
import Term from '../../components/ui/Term'
import { useWineStore } from '../../stores/useWineStore'

const GLASS_LABEL: Record<Wine['glass_type'], string> = {
  bordeaux: '보르도 글라스',
  burgundy: '부르고뉴 글라스',
  flute: '플루트 글라스',
  white: '화이트 와인 글라스',
  dessert: '디저트 와인 글라스',
}

function AttrBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="w-8 shrink-0 text-gray-400">
        <Term>{label}</Term>
      </span>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-gray-100">
        <div className="h-full rounded-full bg-wine-400" style={{ width: `${value * 20}%` }} />
      </div>
      <span className="w-6 text-right text-gray-500">{value}/5</span>
    </div>
  )
}

function Sparkline({ points }: { points: { date: string; price: number }[] }) {
  if (points.length < 2) return null
  const w = 280
  const h = 60
  const prices = points.map((p) => p.price)
  const min = Math.min(...prices)
  const max = Math.max(...prices)
  const span = max - min || 1
  const path = points
    .map((p, i) => {
      const x = (i / (points.length - 1)) * w
      const y = h - ((p.price - min) / span) * (h - 8) - 4
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="mt-2 h-16 w-full" role="img" aria-label="가격 추이">
      <path d={path} fill="none" stroke="#b52f50" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

export default function WineDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { pairings, load } = useWineStore()
  const [wine, setWine] = useState<Wine | null | undefined>(undefined)
  const [prices, setPrices] = useState<PriceRecord[]>([])
  const [alertSet, setAlertSet] = useState(false)

  useEffect(() => {
    void load()
    if (!id) return
    void data.getWine(id).then(setWine)
    void data.listPriceRecords(id).then(setPrices)
  }, [id, load])

  const latest = useMemo(() => latestByChannel(prices), [prices])
  const history = useMemo(() => priceHistory(prices), [prices])
  const foods = useMemo(
    () => (wine ? findFoodsForWine(pairings, wine).slice(0, 6) : []),
    [pairings, wine],
  )

  async function setAlert() {
    if (!wine) return
    const target = latest[0] ? Math.round(latest[0].price_krw * 0.9) : wine.avg_price_krw
    await data.addAlert(wine.id, target)
    setAlertSet(true)
  }

  if (wine === undefined) return <Loading />
  if (wine === null)
    return <ErrorState message="와인을 찾을 수 없어요" />

  return (
    <div className="p-4">
      <div className="rounded-3xl bg-gradient-to-b from-wine-50 to-white p-5">
        <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${TYPE_COLOR[wine.type]}`}>
          {TYPE_LABEL[wine.type]}
        </span>
        <h1 className="mt-2 text-xl font-bold">{wine.name_ko}</h1>
        <p className="text-sm text-gray-400">{wine.name_en}</p>
        <p className="mt-1 text-xs text-gray-500">
          {wine.country} {wine.region} · {wine.grape_varieties.join(', ')} · {wine.abv}%
        </p>
        <p className="mt-3 text-sm text-gray-700">{wine.description_ko}</p>

        <div className="mt-4 space-y-1.5">
          <AttrBar label="단맛" value={wine.sweetness} />
          <AttrBar label="산미" value={wine.acidity} />
          <AttrBar label="바디" value={wine.body} />
          <AttrBar label="탄닌" value={wine.tannin} />
        </div>

        <div className="mt-4 flex flex-wrap gap-2 text-[11px] text-gray-500">
          <span className="rounded-full bg-white px-2.5 py-1 shadow-sm">
            🌡️ {wine.serving_temp_min}~{wine.serving_temp_max}°C
          </span>
          <span className="rounded-full bg-white px-2.5 py-1 shadow-sm">
            🥂 {GLASS_LABEL[wine.glass_type]}
          </span>
          <span className="rounded-full bg-white px-2.5 py-1 shadow-sm">
            ⏳ 오픈 후 {wine.open_shelf_life_days}일 이내
          </span>
        </div>
      </div>

      <section className="mt-5">
        <h2 className="px-1 text-sm font-bold text-gray-700">💰 채널별 시세</h2>
        {latest.length === 0 ? (
          <Empty title="아직 시세 정보가 없어요" />
        ) : (
          <div className="mt-2 overflow-hidden rounded-2xl border border-gray-100 bg-white">
            {latest.map((r, i) => (
              <div
                key={r.channel}
                className={`flex items-center justify-between px-4 py-3 text-sm ${
                  i === 0 ? 'bg-wine-50' : i > 0 ? 'border-t border-gray-50' : ''
                }`}
              >
                <span className="flex items-center gap-1.5">
                  {CHANNEL_LABEL[r.channel]}
                  {i === 0 && (
                    <span className="rounded bg-wine-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                      최저가
                    </span>
                  )}
                  {r.is_sale && (
                    <span className="rounded bg-orange-100 px-1.5 py-0.5 text-[10px] font-medium text-orange-600">
                      행사
                    </span>
                  )}
                </span>
                <span className={i === 0 ? 'font-bold text-wine-700' : 'text-gray-600'}>
                  {formatKrw(r.price_krw)}
                </span>
              </div>
            ))}
          </div>
        )}
        <Sparkline points={history} />
        <p className="mt-1 text-center text-[11px] text-gray-400">
          시세는 참고용이며 매장별로 다를 수 있어요
        </p>
        <button
          type="button"
          onClick={setAlert}
          disabled={alertSet}
          className="mt-2 w-full rounded-2xl border border-wine-300 py-3 text-sm font-medium text-wine-700 disabled:border-gray-200 disabled:text-gray-400"
        >
          {alertSet ? '✅ 가격 알림 설정됨' : '🔔 최저가 10% 하락 시 알림받기'}
        </button>
      </section>

      <section className="mt-5">
        <h2 className="px-1 text-sm font-bold text-gray-700">🍽️ 어울리는 음식</h2>
        {foods.length === 0 ? (
          <Empty emoji="🤔" title="페어링 정보가 아직 없어요" />
        ) : (
          <div className="mt-2 space-y-2">
            {foods.map((p) => (
              <Link
                key={p.id}
                to={`/pairing?q=${encodeURIComponent(p.food_name_ko)}`}
                className="flex items-center justify-between rounded-2xl bg-white p-4 shadow-sm"
              >
                <div>
                  <p className="font-semibold">
                    {p.food_name_ko}
                    {p.match_level === 'specific' && (
                      <span className="ml-1.5 text-[10px] font-bold text-wine-600">찰떡궁합</span>
                    )}
                  </p>
                  <p className="mt-0.5 text-xs text-gray-500">{p.reason_ko}</p>
                </div>
                <span className="text-xs text-gray-400">{'★'.repeat(p.match_score)}</span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <div className="mt-5 grid grid-cols-2 gap-2">
        <Link
          to={`/stores?wine=${wine.id}`}
          className="rounded-2xl bg-wine-600 py-3 text-center text-sm font-bold text-white"
        >
          📍 픽업 매장 찾기
        </Link>
        <Link
          to={`/cellar?add=${wine.id}`}
          className="rounded-2xl border border-wine-300 py-3 text-center text-sm font-medium text-wine-700"
        >
          📔 다이어리에 기록
        </Link>
      </div>
    </div>
  )
}
