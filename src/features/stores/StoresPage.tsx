import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import type { Store, StoreInventory } from '../../types'
import { data } from '../../lib/data'
import { SEOUL_REGIONS, distanceKm, formatDistance, getCurrentPosition } from '../../lib/geo'
import { CHANNEL_LABEL } from '../../lib/price'
import { Empty, Loading } from '../../components/ui/states'
import KakaoMap from '../../components/KakaoMap'
import { getKakaoKey } from '../../lib/kakao'
import { useWineStore } from '../../stores/useWineStore'
import { useBarStore } from '../../stores/useBarStore'

type Position = { lat: number; lng: number }

export default function StoresPage() {
  const [params] = useSearchParams()
  const wineId = params.get('wine')
  // 와인이 우선. 매대 스캔·스피릿 화면에서는 ?spirit=으로 들어온다.
  const spiritId = wineId ? null : params.get('spirit')
  const { wines, load: loadWines } = useWineStore()
  const spirits = useBarStore((s) => s.spirits)
  const loadBar = useBarStore((s) => s.load)

  const [stores, setStores] = useState<Store[] | null>(null)
  const [inventory, setInventory] = useState<StoreInventory[]>([])
  const [pos, setPos] = useState<Position | null>(null)
  const [posDenied, setPosDenied] = useState(false)
  const [region, setRegion] = useState(0)

  useEffect(() => {
    void loadWines()
    if (spiritId) void loadBar()
    void data.listStores().then(setStores)
    if (wineId) void data.listStoreInventory(wineId).then(setInventory)
    else if (spiritId) void data.listSpiritStoreInventory(spiritId).then(setInventory)
    void getCurrentPosition().then((p) => {
      if (p) setPos(p)
      else setPosDenied(true)
    })
  }, [wineId, spiritId, loadWines, loadBar])

  const center = pos ?? SEOUL_REGIONS[region]
  const productName = wineId
    ? wines.find((w) => w.id === wineId)?.name_ko
    : spiritId
      ? spirits.find((s) => s.id === spiritId)?.name_ko
      : undefined
  const byProduct = Boolean(wineId || spiritId)
  const stockByStore = useMemo(
    () => new Map(inventory.map((iv) => [iv.store_id, iv])),
    [inventory],
  )

  const sorted = useMemo(() => {
    if (!stores) return []
    let list = stores
    if (byProduct) list = list.filter((s) => stockByStore.has(s.id))
    return [...list]
      .map((s) => ({ store: s, dist: distanceKm(center.lat, center.lng, s.lat, s.lng) }))
      .sort((a, b) =>
        Number(stockByStore.get(b.store.id)?.in_stock === true) -
        Number(stockByStore.get(a.store.id)?.in_stock === true) || a.dist - b.dist,
      )
  }, [stores, byProduct, stockByStore, center])

  // 새 배열 참조로 KakaoMap effect가 매 렌더 재실행돼 지도를 재생성하지 않도록 메모이즈
  const markers = useMemo(
    () =>
      sorted.map(({ store }) => ({ id: store.id, lat: store.lat, lng: store.lng, title: store.name })),
    [sorted],
  )

  const hasMapKey = getKakaoKey() !== null

  if (!stores) return <Loading />

  return (
    <div className="p-4">
      <h1 className="px-1 text-xl font-bold font-display">픽업 매장 찾기</h1>
      <Link to="/bars" className="mt-1 block px-1 text-sm text-wine-700 underline">
        마시러 갈 곳을 찾나요? → 주변 바
      </Link>
      {productName && (
        <p className="mt-1 px-1 text-sm text-muted">
          <b className="text-wine-700">{productName}</b>의 매장별 재고 기록이에요
        </p>
      )}

      <div className="mt-3 rounded-2xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-800">
        ⚖️ 주류는 <b>온라인 결제 후 매장 픽업</b>만 가능합니다 (통신판매 불가).
        스마트오더 뱃지가 있는 매장은 앱에서 미리 주문할 수 있어요.
      </div>

      {posDenied && (
        <div className="mt-3">
          <label htmlFor="region" className="px-1 text-xs text-faint">
            위치 권한이 꺼져 있어요 — 지역을 선택하세요
          </label>
          <select
            id="region"
            value={region}
            onChange={(e) => setRegion(Number(e.target.value))}
            className="mt-1 w-full rounded-2xl border border-line bg-surface px-4 py-3 text-sm"
          >
            {SEOUL_REGIONS.map((r, i) => (
              <option key={r.name} value={i}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {hasMapKey ? (
        <div className="mt-3">
          <KakaoMap markers={markers} center={center} />
        </div>
      ) : (
        <p className="mt-3 rounded-2xl bg-surface-2 p-3 text-center text-xs text-faint">
          지도는 Kakao Maps 키 설정 시 표시돼요 — 아래 리스트로 확인하세요
        </p>
      )}

      <div className="mt-4 space-y-2">
        {sorted.length === 0 ? (
          <Empty
            title={byProduct ? '이 상품의 매장 재고 기록이 없어요' : '조건에 맞는 매장이 없어요'}
            hint={byProduct ? '재고는 매장의 최신 안내를 확인해 보세요' : '다른 지역을 선택해보세요'}
          />
        ) : (
          sorted.map(({ store, dist }) => {
            const stock = stockByStore.get(store.id)
            return (
              <div key={store.id} className="rounded-2xl bg-surface p-4 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold">
                      {store.name}
                      <span className="ml-1.5 text-[11px] font-normal text-faint">
                        {CHANNEL_LABEL[store.channel]}
                      </span>
                    </p>
                    <p className="mt-0.5 truncate text-xs text-muted">{store.address}</p>
                    <p className="mt-0.5 text-xs text-faint">{store.phone}</p>
                  </div>
                  <span className="shrink-0 text-sm font-bold text-wine-700">
                    {formatDistance(dist)}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {store.smart_order_available && (
                    <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">
                      📱 스마트오더
                    </span>
                  )}
                  {stock &&
                    (stock.in_stock ? (
                      <span className="rounded-full bg-green-50 px-2 py-0.5 text-[11px] font-medium text-green-700">
                        ✅ 재고 있음 ({stock.last_checked} 확인)
                      </span>
                    ) : (
                      <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] text-muted">
                        재고 없음 ({stock.last_checked} 확인)
                      </span>
                    ))}
                </div>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
