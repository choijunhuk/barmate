import PersonalPhoto from '../../components/ui/PersonalPhoto'
import { usePersonalPhotos } from '../../stores/usePersonalPhotos'
import ExternalPhoto from '../../components/ui/ExternalPhoto'
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import type { PriceRecord, Wine } from '../../types'
import { data } from '../../lib/data'
import { findFoodsForWine } from '../../lib/pairing'
import { CHANNEL_LABEL, latestByChannel, priceHistory } from '../../lib/price'
import { latestFreshness } from '../../lib/freshness'
import { TYPE_LABEL, TYPE_COLOR, formatKrw } from '../../components/ui/WineCard'
import { DetailSkeleton, Empty, ErrorState } from '../../components/ui/states'
import { DetailHeader } from '../../components/ui/DetailHeader'
import PersonalRating from '../../components/ui/PersonalRating'
import { Button } from '../../components/ui/primitives'
import Term from '../../components/ui/Term'
import BeverageImage from '../../components/ui/BeverageImage'
import PriceHistoryChart from '../../components/ui/PriceHistoryChart'
import ImageAttribution, { useBeverageImage } from '../../components/ui/ImageAttribution'
import { useWineStore } from '../../stores/useWineStore'

const GLASS_LABEL: Record<NonNullable<Wine['glass_type']>, string> = {
  bordeaux: '보르도 글라스',
  burgundy: '부르고뉴 글라스',
  flute: '플루트 글라스',
  white: '화이트 와인 글라스',
  dessert: '디저트 와인 글라스',
}

function AttrBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="w-8 shrink-0 text-faint">
        <Term>{label}</Term>
      </span>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
        <div className="h-full rounded-full bg-wine-400" style={{ width: `${value * 20}%` }} />
      </div>
      <span className="w-6 text-right text-muted">{value}/5</span>
    </div>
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

  const personalPhoto = usePersonalPhotos((photos) => photos['wine:' + id])
  const heroImage = useBeverageImage(id ? { kind: 'wine', id } : null)
  const latest = useMemo(() => latestByChannel(prices), [prices])
  const history = useMemo(() => priceHistory(prices), [prices])
  const freshness = useMemo(() => latestFreshness(prices, new Date()), [prices])
  const foods = useMemo(
    () => (wine ? findFoodsForWine(pairings, wine).slice(0, 6) : []),
    [pairings, wine],
  )

  async function setAlert() {
    if (!wine) return
    const target = latest[0] ? Math.round(latest[0].price_krw * 0.9) : wine.avg_price_krw
    if (target == null) return
    await data.addAlert(wine.id, target)
    setAlertSet(true)
  }

  if (wine === undefined) return <DetailSkeleton />
  if (wine === null)
    return <ErrorState message="와인을 찾을 수 없어요" />

  return (
    <div className="p-4">
      <DetailHeader fallback="/recommend" />
      <div className="rounded-3xl bg-gradient-to-b from-wine-50 to-surface p-5">
        <div className="flex gap-4">
          <BeverageImage
            id={wine.id}
            kind="wine"
            category={wine.type}
            name={wine.name_ko}
            abv={wine.abv}
            imageUrl={heroImage?.url ?? wine.image_url}
            className="h-24 w-24 shrink-0 rounded-2xl"
          />
          <div className="min-w-0 flex-1">
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${TYPE_COLOR[wine.type]}`}>
              {TYPE_LABEL[wine.type]}
            </span>
            <h1 className="font-display mt-2 text-xl font-semibold">{wine.name_ko}</h1>
            <p className="text-sm text-faint">{wine.name_en}</p>
            {!personalPhoto && <ImageAttribution image={heroImage} />}
          </div>
        </div>
        <p className="mt-1 text-xs text-muted">
          {wine.country} {wine.region} · {wine.grape_varieties.join(', ')} · {wine.abv}%
        </p>
        <PersonalPhoto key={"personal-" + wine.id} kind="wine" id={wine.id} hasOriginal={Boolean(heroImage?.url || wine.image_url)} />
        {!personalPhoto && !heroImage && !wine.image_url && <ExternalPhoto key={wine.id} kind="wine" item={wine} />}
        <p className="mt-3 text-sm text-ink">{wine.description_ko}</p>

        {(wine.sweetness != null || wine.acidity != null || wine.body != null || wine.tannin != null) && (
          <div className="mt-4 space-y-1.5">
            {wine.sweetness != null && <AttrBar label="단맛" value={wine.sweetness} />}
            {wine.acidity != null && <AttrBar label="산미" value={wine.acidity} />}
            {wine.body != null && <AttrBar label="바디" value={wine.body} />}
            {wine.tannin != null && <AttrBar label="탄닌" value={wine.tannin} />}
          </div>
        )}

        <div className="mt-4 flex flex-wrap gap-2 text-[11px] text-muted">
          {wine.serving_temp_min != null && wine.serving_temp_max != null && (
            <span className="rounded-full bg-surface px-2.5 py-1 shadow-sm">
              🌡️ {wine.serving_temp_min}~{wine.serving_temp_max}°C
            </span>
          )}
          {wine.glass_type && (
            <span className="rounded-full bg-surface px-2.5 py-1 shadow-sm">🥂 {GLASS_LABEL[wine.glass_type]}</span>
          )}
          {wine.open_shelf_life_days != null && (
            <span className="rounded-full bg-surface px-2.5 py-1 shadow-sm">⏳ 오픈 후 {wine.open_shelf_life_days}일 이내</span>
          )}
        </div>
        {wine.id.startsWith('xwines-') && (
          <p className="mt-3 text-xs text-muted">
            자료 출처: <a className="underline" href="https://github.com/rogerioxavier/X-Wines" target="_blank" rel="noreferrer">X-Wines 공개 데이터</a>
          </p>
        )}
      </div>

      <PersonalRating kind="wine" id={wine.id} />

      <section className="mt-5">
        <h2 className="px-1 text-base font-bold text-ink">💰 채널별 시세</h2>
        {latest.length === 0 ? (
          <Empty title="아직 시세 정보가 없어요" />
        ) : (
          <div className="mt-2 overflow-hidden rounded-2xl border border-line bg-surface">
            {latest.map((r, i) => (
              <div
                key={r.channel}
                className={`flex items-center justify-between px-4 py-3 text-sm ${
                  i === 0 ? 'bg-wine-50' : i > 0 ? 'border-t border-line' : ''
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
                <span className={i === 0 ? 'font-bold text-wine-700' : 'text-muted'}>
                  {formatKrw(r.price_krw)}
                </span>
              </div>
            ))}
          </div>
        )}
        <PriceHistoryChart points={history} />
        {freshness && (
          <p className={`mt-1 text-center text-[11px] ${freshness.stale ? 'text-faint' : 'text-muted'}`}>
            {freshness.label}
            {freshness.stale && ' · 오래된 정보일 수 있어요'}
          </p>
        )}
        <p className="mt-1 text-center text-[11px] text-faint">
          시세는 참고용이며 매장별로 다를 수 있어요
        </p>
        {(latest.length > 0 || wine.avg_price_krw != null) && (
          <Button variant="secondary" full className="mt-2" onClick={setAlert} disabled={alertSet}>
            {alertSet ? '✅ 가격 알림 설정됨' : '🔔 최저가 10% 하락 시 알림받기'}
          </Button>
        )}
      </section>

      <section className="mt-5">
        <h2 className="px-1 text-base font-bold text-ink">🍽️ 어울리는 음식</h2>
        {foods.length === 0 ? (
          <Empty emoji="🤔" title="페어링 정보가 아직 없어요" />
        ) : (
          <div className="mt-2 space-y-2">
            {foods.map((p) => (
              <Link
                key={p.id}
                to={`/pairing?q=${encodeURIComponent(p.food_name_ko)}`}
                className="flex items-center justify-between rounded-2xl bg-surface p-4 shadow-sm"
              >
                <div>
                  <p className="font-semibold">
                    {p.food_name_ko}
                    {p.match_level === 'specific' && (
                      <span className="ml-1.5 text-[10px] font-bold text-wine-600">찰떡궁합</span>
                    )}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">{p.reason_ko}</p>
                </div>
                <span className="text-xs text-faint">{'★'.repeat(p.match_score)}</span>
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
        <Link
          to="/bars?kind=wine"
          className="col-span-2 rounded-2xl border border-wine-300 py-3 text-center text-sm font-medium text-wine-700"
        >
          <span aria-hidden="true">🍷</span> 바에서 마시기
        </Link>
      </div>
    </div>
  )
}
