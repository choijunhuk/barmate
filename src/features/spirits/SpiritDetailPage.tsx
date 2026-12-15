import AddBottle from '../bar/AddBottle'
import PersonalPhoto from '../../components/ui/PersonalPhoto'
import { usePersonalPhotos } from '../../stores/usePersonalPhotos'
import ExternalPhoto from '../../components/ui/ExternalPhoto'
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import type { PriceRecord, StoreInventory } from '../../types'
import { data } from '../../lib/data'
import { CHANNEL_LABEL, latestByChannel, priceHistory } from '../../lib/price'
import { buyIndicator, highballRecipes, serveSuggestions, SERVE_LABEL, SPIRIT_CATEGORY_LABEL } from '../../lib/spirit'
import { latestFreshness } from '../../lib/freshness'
import { formatKrw } from '../../components/ui/WineCard'
import { DetailSkeleton, Empty, ErrorState } from '../../components/ui/states'
import { DetailHeader } from '../../components/ui/DetailHeader'
import PersonalRating from '../../components/ui/PersonalRating'
import { Button } from '../../components/ui/primitives'
import PriceHistoryChart from '../../components/ui/PriceHistoryChart'
import BeverageImage from '../../components/ui/BeverageImage'
import ImageAttribution, { useBeverageImage } from '../../components/ui/ImageAttribution'
import { kindForSpiritCategory } from '../../lib/barPlace'
import { useBarStore } from '../../stores/useBarStore'
import { useWineStore } from '../../stores/useWineStore'

export default function SpiritDetailPage() {
  const { id } = useParams<{ id: string }>()
  const bar = useBarStore()
  const { pairings, load: loadWines } = useWineStore()
  const [prices, setPrices] = useState<PriceRecord[]>([])
  const [inventory, setInventory] = useState<StoreInventory[]>([])
  const [alertSet, setAlertSet] = useState(false)
  const personalPhoto = usePersonalPhotos((photos) => photos['spirit:' + id])
  const heroImage = useBeverageImage(id ? { kind: 'spirit', id } : null)

  useEffect(() => {
    void bar.load()
    void loadWines()
    if (!id) return
    void data.listSpiritPriceRecords(id).then(setPrices)
    void data.listSpiritStoreInventory(id).then(setInventory)
  }, [id, bar, loadWines])

  const spirit = bar.spirits.find((s) => s.id === id)
  const latest = useMemo(() => latestByChannel(prices), [prices])
  const history = useMemo(() => priceHistory(prices), [prices])
  const freshness = useMemo(() => latestFreshness(prices, new Date()), [prices])
  const indicator = useMemo(() => buyIndicator(prices, new Date()), [prices])
  const foods = useMemo(() => pairings.filter((p) => p.spirit_id === id).slice(0, 5), [pairings, id])
  const soldOutSomewhere = inventory.some((iv) => !iv.in_stock)

  if (!bar.loaded) return <DetailSkeleton />
  if (!spirit) return <ErrorState message="스피릿을 찾을 수 없어요" />
  const barKind = kindForSpiritCategory(spirit.category)
  const peatLevel = spirit.peat_level
  const shelfLife = spirit.open_shelf_life_days != null ? `${spirit.open_shelf_life_days}일`
    : spirit.open_shelf_life_months != null ? `${spirit.open_shelf_life_months}개월` : null

  async function setRestockAlert() {
    if (!spirit) return
    await data.addRestockAlert(spirit.id)
    setAlertSet(true)
  }

  return (
    <div className="p-4">
      <DetailHeader fallback="/spirits" />
      <div className="rounded-3xl bg-gradient-to-b from-amber-50 to-surface p-5">
        <span className="rounded-full bg-surface px-2.5 py-1 text-[11px] shadow-sm">
          {SPIRIT_CATEGORY_LABEL[spirit.category]}
          {spirit.subcategory && ` · ${spirit.subcategory.replace('_', ' ')}`}
        </span>
        <h1 className="font-display mt-2 text-xl font-semibold">{spirit.name_ko}</h1>
        {spirit.name_en !== spirit.name_ko && <p className="text-sm text-faint">{spirit.name_en}</p>}
        <BeverageImage
          id={spirit.id}
          kind="spirit"
          category={spirit.category}
          name={spirit.name_ko}
          imageUrl={heroImage?.url ?? spirit.image_url}
          className="mt-3 h-48 w-full rounded-2xl"
        />
        {!personalPhoto && <ImageAttribution image={heroImage} />}
        <p className="mt-1 text-xs text-muted">
          {[spirit.country, spirit.region, `${spirit.abv}%`, spirit.volume_ml != null && `${spirit.volume_ml}ml`,
            shelfLife && `오픈 후 ${shelfLife} 이내 권장`].filter(Boolean).join(' · ')}
        </p>
        {spirit.description_ko && <p className="mt-3 text-sm text-ink">{spirit.description_ko}</p>}
        <PersonalPhoto key={"personal-" + spirit.id} kind="spirit" id={spirit.id} hasOriginal={Boolean(heroImage?.url || spirit.image_url)} />
        {!personalPhoto && !heroImage && !spirit.image_url && <ExternalPhoto key={spirit.id} kind="spirit" item={spirit} />}
        {spirit.source_url && (
          <div className="mt-2 flex flex-wrap items-center gap-x-3">
            <a className="inline-flex min-h-11 items-center text-sm font-medium text-amber-800 underline" href={spirit.source_url} target="_blank" rel="noreferrer">
              제품 출처 보기
            </a>
            <a className="inline-flex min-h-11 items-center text-xs text-muted underline" href="https://github.com/the-remade-agency/global-spirits-inventory" target="_blank" rel="noreferrer">
              Global Spirits Inventory · CC BY 4.0
            </a>
          </div>
        )}

        {spirit.flavor_notes.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">
          {spirit.flavor_notes.map((n) => (
            <span key={n} className="rounded-full bg-surface px-2.5 py-1 text-[11px] text-muted shadow-sm">
              {n}
            </span>
          ))}
        </div>}

        {spirit.category === 'whisky' && peatLevel != null && (
          <div className="mt-3 flex items-center gap-2 text-xs">
            <span className="text-faint">피트</span>
            <div className="flex gap-0.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <span
                  key={n}
                  className={`h-3 w-5 rounded-sm ${n <= peatLevel ? 'bg-gray-800' : 'bg-line'}`}
                />
              ))}
            </div>
            <span className="text-muted">
              {peatLevel === 0 ? '논피트' : peatLevel >= 4 ? '강한 스모크' : '은은한 스모크'}
            </span>
          </div>
        )}
      </div>

      <AddBottle key={spirit.id} spirit={spirit} />
      <PersonalRating kind="spirit" id={spirit.id} />

      {spirit.recommended_serve.length > 0 && <section className="mt-5">
        <h2 className="px-1 text-base font-bold text-ink">🥃 이 병 어떻게 마실까</h2>
        <div className="mt-2 space-y-2">
          {serveSuggestions(spirit).map(({ style, reason }) => (
            <div key={style} className="rounded-2xl bg-surface p-4 shadow-sm">
              <p className="font-semibold">{SERVE_LABEL[style]}</p>
              <p className="mt-0.5 text-xs text-muted">{reason}</p>
            </div>
          ))}
        </div>
      </section>}

      {spirit.recommended_serve.includes('highball') && (
        <section className="mt-4 rounded-2xl bg-sky-50 p-4">
          <h2 className="text-sm font-bold text-sky-800">🫧 하이볼 레시피</h2>
          {highballRecipes(spirit).map((r) => (
            <div key={r.mixer} className="mt-2 text-sm text-sky-900">
              <b>{spirit.name_ko.split(' ')[0]} 1 : {r.mixer} {r.ratio.split(':')[1]}</b> + {r.garnish}
              <p className="text-xs text-sky-700">{r.note}</p>
            </div>
          ))}
        </section>
      )}

      <section className="mt-5">
        <div className="flex items-baseline justify-between px-1">
          <h2 className="text-base font-bold text-ink">💰 시세 & 살 때 지표</h2>
        </div>
        {indicator && (
          <div
            className={`mt-2 rounded-2xl p-4 ${
              indicator.verdict === 'good_time'
                ? 'bg-green-50'
                : indicator.verdict === 'expensive'
                  ? 'bg-red-50'
                  : 'bg-surface-2'
            }`}
          >
            <p className="text-sm font-bold">
              {indicator.verdict === 'good_time' && '📉 지금이 살 때! '}
              {indicator.verdict === 'expensive' && '📈 평소보다 비싸요 '}
              {indicator.verdict === 'normal' && '➖ 평균 수준 '}
              <span className="font-normal text-muted">
                6개월 평균 대비 {indicator.diffPct > 0 ? '+' : ''}
                {indicator.diffPct}%
              </span>
            </p>
            <p className="mt-0.5 text-xs text-muted">
              현재 최저 {formatKrw(indicator.currentLowest)} / 6개월 평균 {formatKrw(indicator.sixMonthAvg)}
            </p>
          </div>
        )}
        <PriceHistoryChart points={history} />
        {latest.length === 0 ? (
          <Empty title="아직 시세 정보가 없어요" />
        ) : (
          <div className="mt-2 overflow-hidden rounded-2xl border border-line bg-surface">
            {latest.map((r, i) => (
              <div
                key={r.channel}
                className={`flex items-center justify-between px-4 py-3 text-sm ${
                  i === 0 ? 'bg-wine-50' : 'border-t border-line'
                }`}
              >
                <span>
                  {CHANNEL_LABEL[r.channel]}
                  {i === 0 && (
                    <span className="ml-1.5 rounded bg-wine-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                      최저가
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
        {freshness && (
          <p className={`mt-1 text-center text-[11px] ${freshness.stale ? 'text-faint' : 'text-muted'}`}>
            {freshness.label}
            {freshness.stale && ' · 오래된 정보일 수 있어요'}
          </p>
        )}
        <p className="mt-1 text-center text-[11px] text-faint">시세는 참고용이며 매장별로 다를 수 있어요</p>

        <Button variant="secondary" full className="mt-2" onClick={setRestockAlert} disabled={alertSet}>
          {alertSet
            ? '✅ 입고 알림 설정됨'
            : soldOutSomewhere
              ? '🔔 품절 매장 입고되면 알림받기'
              : '🔔 재입고·입고 알림받기'}
        </Button>
      </section>

      {foods.length > 0 && (
        <section className="mt-5">
          <h2 className="px-1 text-base font-bold text-ink">🍽️ 어울리는 안주</h2>
          <div className="mt-2 space-y-2">
            {foods.map((p) => (
              <div key={p.id} className="rounded-2xl bg-surface p-4 shadow-sm">
                <p className="font-semibold">
                  {p.food_name_ko}
                  {p.match_level === 'specific' && (
                    <span className="ml-1.5 text-[10px] font-bold text-wine-600">찰떡궁합</span>
                  )}
                </p>
                <p className="mt-0.5 text-xs text-muted">{p.reason_ko}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="mt-5 grid grid-cols-2 gap-2">
        <Link
          to={`/stores`}
          className="rounded-2xl bg-wine-600 py-3 text-center text-sm font-bold text-white"
        >
          📍 픽업 매장 찾기
        </Link>
        <Link
          to={`/bar`}
          className="rounded-2xl border border-wine-300 py-3 text-center text-sm font-medium text-wine-700"
        >
          🧰 내 바에 추가
        </Link>
        {barKind && (
          <Link
            to={`/bars?kind=${barKind}`}
            className="col-span-2 rounded-2xl border border-wine-300 py-3 text-center text-sm font-medium text-wine-700"
          >
            <span aria-hidden="true">🥃</span> 바에서 마시기
          </Link>
        )}
      </div>
    </div>
  )
}
