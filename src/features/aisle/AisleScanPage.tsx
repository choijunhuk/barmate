import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { aiAvailable, aiErrorView, scanAisle } from '../../lib/ai'
import { AISLE_MAX_SHOTS, AISLE_TOTAL_LIMIT, mergeAisleItems, type AisleItem, type AisleKind } from '../../lib/ai/aisle'
import { MENU_IMAGE } from '../../lib/ai/menu'
import AiKeyRequired from '../../components/ui/AiKeyRequired'
import CameraCapture from '../../components/CameraCapture'
import { formatKrw } from '../../components/ui/WineCard'
import { compressImage } from '../../lib/cellar'
import { computeMenuTaste } from '../../lib/menuPick'
import { aisleMatch, productKey, rankAisle, type AisleDb, type AisleRow } from '../../lib/aisle/pick'
import { REF_ML, ageLabel, placeLabel, verdictText, type PricePoint } from '../../lib/aisle/compare'
import {
  clearSeenPrices,
  loadSeenPrices,
  localDate,
  rememberSeenPrices,
  type ProductKind,
  type SeenPrice,
} from '../../lib/aisle/seenPrices'
import { CHANNEL_LABEL } from '../../lib/price'
import { data } from '../../lib/data'
import { track } from '../../lib/analytics'
import { useProfileStore } from '../../stores/useProfileStore'
import { useWineStore } from '../../stores/useWineStore'
import { useBarStore } from '../../stores/useBarStore'
import type { CellarEntry, Channel, PriceRecord } from '../../types'
import { clearAisleSession, loadAisleSession, saveAisleSession } from './aisleSession'

const STORE_CHANNELS: readonly Channel[] = ['costco', 'traders', 'emart', 'lotte', 'gs25', 'cu', 'other']

const GROUPS: { kinds: readonly AisleKind[]; title: string }[] = [
  { kinds: ['spirit'], title: '위스키·스피릿' },
  { kinds: ['wine'], title: '와인' },
  { kinds: ['beer', 'other'], title: '그 밖의 술' },
]

const DETAIL_PATH = { wine: 'wine', spirit: 'spirit', cocktail: 'cocktail' } as const

const READ_FAILED = '진열대를 읽지 못했어요. 라벨과 가격표가 보이게 다시 찍어주세요 📷'
const NOTHING_FOUND = '술 상품을 찾지 못했어요. 가격표와 라벨이 보이게 가까이에서 다시 찍어보세요'
const NOTHING_NEW = '이 사진에서 새 상품을 찾지 못했어요'
const NO_PRICES = '가격표를 못 읽었어요. 가격표가 화면에 들어오게 찍으면 비교해 드려요'

const TONE_CLASS = {
  good: 'bg-green-50 text-green-700',
  neutral: 'bg-surface-2 text-muted',
  bad: 'bg-red-50 text-red-600',
} as const

type PriceMap = ReadonlyMap<string, PriceRecord[]>

const volumeLabel = (ml: number) => (ml >= 1000 ? `${ml / 1000}L` : `${ml}ml`)

const isProduct = (kind: string): kind is ProductKind => kind === 'wine' || kind === 'spirit'

// 매칭된 상품의 기록 시세를 불러온다. 같은 상품은 화면이 열려 있는 동안 한 번만 요청한다.
async function fetchPrices(
  list: AisleItem[],
  db: AisleDb,
  cache: Map<string, Promise<PriceRecord[]>>,
): Promise<Map<string, PriceRecord[]>> {
  const out = new Map<string, PriceRecord[]>()
  await Promise.all(
    list.map(async (item) => {
      const m = aisleMatch(item, db)
      if (!m || !isProduct(m.kind)) return
      const key = productKey(m.kind, m.id)
      let req = cache.get(key)
      if (!req) {
        req = (m.kind === 'wine' ? data.listPriceRecords(m.id) : data.listSpiritPriceRecords(m.id)).catch(() => [])
        cache.set(key, req)
      }
      out.set(key, await req)
    }),
  )
  return out
}

function mergePrices(prev: PriceMap, found: Map<string, PriceRecord[]>): PriceMap {
  if ([...found].every(([k, v]) => prev.get(k) === v)) return prev
  return new Map([...prev, ...found])
}

// 이 매장에서 찍은 가격 → 내가 본 가격 (DB 상품 + 가격 있는 것만, 상품당 1개)
function toSeenPrices(found: AisleItem[], db: AisleDb, here: Channel, now: Date): SeenPrice[] {
  const out = new Map<string, SeenPrice>()
  for (const item of found) {
    const m = aisleMatch(item, db)
    if (!m || !isProduct(m.kind) || item.price_krw === null) continue
    const key = productKey(m.kind, m.id)
    if (out.has(key)) continue
    out.set(key, {
      kind: m.kind,
      id: m.id,
      channel: here,
      price_krw: item.price_krw,
      volume_ml: item.volume_ml,
      seen_at: localDate(now),
    })
  }
  return [...out.values()]
}

function displayName(row: AisleRow): string {
  return row.item.name_ko ?? row.match?.name_ko ?? row.item.name
}

function PriceBadge({ row }: { row: AisleRow }) {
  let text: string
  let tone: keyof typeof TONE_CLASS = 'neutral'
  if (row.item.price_krw === null) text = '가격표를 못 읽었어요'
  else if (!row.compare || row.compare.verdict === 'unknown') text = '시세 없음'
  else ({ text, tone } = verdictText(row.compare))
  return <span className={`shrink-0 rounded-lg px-2 py-1 text-xs font-medium ${TONE_CLASS[tone]}`}>{text}</span>
}

function PickCard({ row, now }: { row: AisleRow; now: Date }) {
  const { item, match, compare } = row
  const name = displayName(row)
  return (
    <li className="rounded-2xl bg-surface p-4 shadow-sm">
      <div className="flex items-baseline justify-between gap-2">
        <div className="min-w-0">
          <p className="text-lg font-bold">{name}</p>
          {item.name !== name && <p className="text-xs text-faint">{item.name}</p>}
        </div>
        {item.price_krw !== null && (
          <div className="shrink-0 text-right">
            <p className="nums font-bold text-wine-700">{formatKrw(item.price_krw)}</p>
            {item.volume_ml !== null && <p className="text-xs text-faint">{volumeLabel(item.volume_ml)}</p>}
          </div>
        )}
      </div>
      {row.valueReason && compare && (
        <p className="mt-2 text-sm font-medium text-green-700">
          <span aria-hidden="true">💰</span> {row.valueReason}{' '}
          {compare.converted && match && isProduct(match.kind) && (
            <span className="nums text-xs font-normal text-muted">
              ({REF_ML[match.kind]}ml 환산 {formatKrw(compare.refPrice)})
            </span>
          )}
        </p>
      )}
      {compare?.cheapest && (
        <p className="mt-0.5 text-xs text-faint">
          {placeLabel(compare.cheapest.channel)} 시세 · {ageLabel(compare.cheapest.date, now)}
        </p>
      )}
      {row.reasons.length > 0 && (
        <p className="mt-1 text-sm text-muted">
          <span aria-hidden="true">💡</span> {row.reasons.join(' · ')}
        </p>
      )}
      {match && (
        <Link
          to={`/${DETAIL_PATH[match.kind]}/${match.id}`}
          className="mt-3 block rounded-xl border border-wine-300 py-2 text-center text-sm font-medium text-wine-700"
        >
          상세 보기
        </Link>
      )}
    </li>
  )
}

function PriceLine({ point, label, refPrice, now }: { point: PricePoint; label: string; refPrice: number; now: Date }) {
  const diff = Math.round(((point.price - refPrice) / refPrice) * 100)
  return (
    <tr className={point.stale ? 'text-faint' : 'text-ink'}>
      <th scope="row" className="py-1 pr-2 text-left font-normal">
        {label} {point.mine && <span className="ml-1 rounded bg-wine-50 px-1 text-wine-700">내가 본 가격</span>}
      </th>
      <td className="nums py-1 pr-2 text-right">{formatKrw(point.price)}</td>
      <td className="py-1 pr-2 text-right">{ageLabel(point.date, now)}</td>
      <td className="nums py-1 text-right">{diff === 0 ? '같음' : diff > 0 ? `+${diff}%` : `−${-diff}%`}</td>
    </tr>
  )
}

function RowDetails({ row, now }: { row: AisleRow; now: Date }) {
  const { compare, match } = row
  if (!compare || !match) return null
  return (
    <div className="px-3 pb-3 text-xs">
      {compare.converted && isProduct(match.kind) && (
        <p className="text-muted">
          {REF_ML[match.kind]}ml로 환산한 {formatKrw(compare.refPrice)}으로 비교해요
        </p>
      )}
      {!compare.volumeKnown && <p className="text-muted">용량이 다르면 비교가 맞지 않을 수 있어요</p>}
      <table className="mt-1 w-full">
        <caption className="sr-only">채널별 시세</caption>
        <thead className="text-faint">
          <tr>
            <th scope="col" className="py-1 text-left font-normal">
              채널
            </th>
            <th scope="col" className="py-1 text-right font-normal">
              가격
            </th>
            <th scope="col" className="py-1 text-right font-normal">
              기준
            </th>
            <th scope="col" className="py-1 text-right font-normal">
              이 가격 대비
            </th>
          </tr>
        </thead>
        <tbody>
          {compare.sameChannel && (
            <PriceLine
              point={compare.sameChannel}
              label={`${CHANNEL_LABEL[compare.sameChannel.channel]} (지금 매장 · 지난 시세)`}
              refPrice={compare.refPrice}
              now={now}
            />
          )}
          {compare.others.map((p) => (
            <PriceLine key={p.channel} point={p} label={CHANNEL_LABEL[p.channel]} refPrice={compare.refPrice} now={now} />
          ))}
        </tbody>
      </table>
      <div className="mt-2 flex gap-2">
        <Link
          to={`/${DETAIL_PATH[match.kind]}/${match.id}`}
          className="flex-1 rounded-xl border border-wine-300 py-2 text-center font-medium text-wine-700"
        >
          상세 보기
        </Link>
        {compare.verdict === 'pricier' && isProduct(match.kind) && (
          <Link
            to={`/stores?${match.kind}=${encodeURIComponent(match.id)}`}
            className="flex-1 rounded-xl bg-wine-600 py-2 text-center font-bold text-white"
          >
            픽업 매장 찾기
          </Link>
        )}
      </div>
    </div>
  )
}

function ShelfRow({ row, expanded, onToggle, now }: { row: AisleRow; expanded: boolean; onToggle: () => void; now: Date }) {
  const name = displayName(row)
  const head = (
    <span className="flex items-center gap-2">
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-ink">{name}</span>
        <span className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
          {row.item.price_krw !== null && (
            <span className="nums">
              {formatKrw(row.item.price_krw)}
              {row.item.volume_ml !== null && ` · ${volumeLabel(row.item.volume_ml)}`}
            </span>
          )}
          {row.warn ? (
            <span className="font-medium text-red-600">⚠ 전에 ★{row.pastRating}</span>
          ) : (
            row.likely && <span className="font-medium text-wine-700">좋아할 것 같아요</span>
          )}
        </span>
      </span>
      <PriceBadge row={row} />
    </span>
  )
  if (!row.compare || row.compare.verdict === 'unknown') return <li className="p-3">{head}</li>
  return (
    <li>
      <button type="button" aria-expanded={expanded} onClick={onToggle} className="block w-full p-3 text-left">
        {head}
      </button>
      {expanded && <RowDetails row={row} now={now} />}
    </li>
  )
}

export default function AisleScanPage() {
  const profile = useProfileStore((s) => s.profile)
  const loadProfile = useProfileStore((s) => s.load)
  const wines = useWineStore((s) => s.wines)
  const loadWines = useWineStore((s) => s.load)
  const spirits = useBarStore((s) => s.spirits)
  const cocktails = useBarStore((s) => s.cocktails)
  const loadBar = useBarStore((s) => s.load)

  const [items, setItems] = useState<AisleItem[]>(() => loadAisleSession()?.items ?? [])
  const [shots, setShots] = useState(() => loadAisleSession()?.shots ?? 0)
  const [here, setHere] = useState<Channel | null>(() => loadAisleSession()?.here ?? null)
  const [entries, setEntries] = useState<CellarEntry[] | null>(null)
  const [prices, setPrices] = useState<PriceMap>(() => new Map())
  // 비교에는 이번 스캔을 시작할 때(화면을 열 때·다시 찍기) 기억돼 있던 가격만 쓴다 — 방금 찍은 가격이 자기 자신과 비교되지 않도록.
  const [seen, setSeen] = useState<SeenPrice[]>(() => loadSeenPrices())
  const [storedCount, setStoredCount] = useState(() => loadSeenPrices().length)
  const [savedCount, setSavedCount] = useState(0)
  const [busy, setBusy] = useState(false)
  const [adding, setAdding] = useState(false)
  const [openRows, setOpenRows] = useState<ReadonlySet<number>>(() => new Set())
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<{ message: string; showSettingsLink: boolean } | null>(null)

  const busyRef = useRef(false)
  const hereRef = useRef(here)
  const entriesRef = useRef<Promise<CellarEntry[]> | null>(null)
  const priceReqRef = useRef(new Map<string, Promise<PriceRecord[]>>())
  const savedKeysRef = useRef(new Set<string>())

  const hasKey = aiAvailable()

  function loadEntries(): Promise<CellarEntry[]> {
    entriesRef.current ??= data.listCellarEntries().catch(() => [])
    return entriesRef.current
  }

  useEffect(() => {
    if (!hasKey) return
    let active = true
    void loadProfile()
    void loadWines()
    void loadBar()
    void loadEntries().then((e) => {
      if (active) setEntries(e)
    })
    return () => {
      active = false
    }
  }, [hasKey, loadProfile, loadWines, loadBar])

  const db: AisleDb = useMemo(() => ({ wines, spirits, cocktails }), [wines, spirits, cocktails])

  // 되살린 목록이나 늦게 도착한 DB의 시세를 채운다
  useEffect(() => {
    if (!hasKey || items.length === 0) return
    let active = true
    void fetchPrices(items, db, priceReqRef.current).then((found) => {
      if (active) setPrices((prev) => mergePrices(prev, found))
    })
    return () => {
      active = false
    }
  }, [hasKey, items, db])

  const taste = useMemo(() => computeMenuTaste(entries ?? [], profile, db), [entries, profile, db])
  // 비교 기준 시각은 다시 계산할 때 함께 잡는다 (시세 "N일 전" 표시도 같은 시각)
  const { rows, picks, now } = useMemo(() => {
    const at = new Date()
    return { ...rankAisle(items, { db, taste, profile, here, prices, seen, now: at }), now: at }
  }, [items, db, taste, profile, here, prices, seen])

  if (!hasKey) {
    return (
      <div className="p-6">
        <h1 className="text-xl font-bold font-display">
          <span aria-hidden="true">🛒</span> 매대 스캔
        </h1>
        <div className="mt-4">
          <AiKeyRequired
            title="매대 스캔"
            description="AI 키를 등록하면 마트 진열대를 찍어 가격을 비교하고 살 만한 술을 골라드려요"
          />
        </div>
      </div>
    )
  }

  function choose(ch: Channel) {
    const next = here === ch ? null : ch
    hereRef.current = next
    setHere(next)
    if (items.length > 0) saveAisleSession({ items, shots, here: next, savedAt: Date.now() })
  }

  async function onFile(file: File, append: boolean) {
    if (busyRef.current) return
    busyRef.current = true
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const compressed = await compressImage(file, MENU_IMAGE)
      const found = await scanAisle(compressed)
      const nextItems = append ? mergeAisleItems(items, found) : found
      if (nextItems.length === 0) {
        clearAisleSession()
        setItems([])
        setShots(0)
        setNotice(NOTHING_FOUND)
        return
      }
      if (append && nextItems.length === items.length) {
        setNotice(NOTHING_NEW)
        return
      }
      await Promise.all([loadWines(), loadBar()])
      const bar = useBarStore.getState()
      const latestDb: AisleDb = { wines: useWineStore.getState().wines, spirits: bar.spirits, cocktails: bar.cocktails }
      const [latestEntries, foundPrices] = await Promise.all([
        loadEntries(),
        fetchPrices(nextItems, latestDb, priceReqRef.current),
      ])
      const hereNow = hereRef.current
      const at = new Date()

      // 매장을 골랐을 때만, 이번 사진에서 본 가격을 이 기기에 기억한다
      if (hereNow) {
        const list = toSeenPrices(found, latestDb, hereNow, at)
        if (list.length > 0) {
          rememberSeenPrices(list, at)
          for (const s of list) savedKeysRef.current.add(productKey(s.kind, s.id))
          setSavedCount(savedKeysRef.current.size)
          setStoredCount(loadSeenPrices(at).length)
        }
      }

      const latestProfile = useProfileStore.getState().profile
      const ranked = rankAisle(nextItems, {
        db: latestDb,
        taste: computeMenuTaste(latestEntries, latestProfile, latestDb),
        profile: latestProfile,
        here: hereNow,
        prices: foundPrices,
        seen,
        now: at,
      })
      const nextShots = append ? shots + 1 : 1
      setPrices((prev) => mergePrices(prev, foundPrices))
      setItems(nextItems)
      setShots(nextShots)
      if (!append) setOpenRows(new Set())
      saveAisleSession({ items: nextItems, shots: nextShots, here: hereNow, savedAt: Date.now() })
      track('aisle_scan', {
        items: nextItems.length,
        matched: ranked.rows.filter((r) => r.match !== null).length,
        priced: nextItems.filter((i) => i.price_krw !== null).length,
        picks: ranked.picks.length,
        shots: nextShots,
      })
    } catch (e) {
      setError(aiErrorView(e, READ_FAILED))
    } finally {
      busyRef.current = false
      setBusy(false)
      setAdding(false)
    }
  }

  function pick(e: React.ChangeEvent<HTMLInputElement>, append: boolean) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (f) void onFile(f, append)
  }

  function reset() {
    clearAisleSession()
    // 새 스캔은 지금까지 기억된 가격 전부와 비교한다 (방금 다른 매장에서 찍은 것 포함).
    // 옆 칸 더 찍기는 스냅샷을 그대로 둔다 — 같은 스캔에서 찍은 가격이 자기 자신과 비교되지 않도록.
    setSeen(loadSeenPrices())
    savedKeysRef.current.clear()
    setSavedCount(0)
    setItems([])
    setShots(0)
    setOpenRows(new Set())
    setAdding(false)
    setNotice(null)
    setError(null)
  }

  function forgetSeen() {
    clearSeenPrices()
    savedKeysRef.current.clear()
    setSeen([])
    setStoredCount(0)
    setSavedCount(0)
  }

  function toggleRow(index: number) {
    setOpenRows((prev) => {
      const next = new Set(prev)
      if (next.has(index)) next.delete(index)
      else next.add(index)
      return next
    })
  }

  const hasItems = items.length > 0
  const atLimit = shots >= AISLE_MAX_SHOTS || items.length >= AISLE_TOTAL_LIMIT
  const noPrices = hasItems && items.every((i) => i.price_krw === null)

  return (
    <div className="p-4">
      <h1 className="px-1 text-xl font-bold font-display">
        <span aria-hidden="true">🛒</span> 매대 스캔
      </h1>
      <p className="mt-1 px-1 text-sm text-muted">마트 진열대를 찍으면 가격을 비교하고, 내 취향에 맞는 술을 골라드려요</p>

      <fieldset className="mt-4">
        <legend className="px-1 text-sm font-medium text-ink">지금 어디예요?</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {STORE_CHANNELS.map((ch) => (
            <button
              key={ch}
              type="button"
              aria-pressed={here === ch}
              onClick={() => choose(ch)}
              className={`min-h-9 rounded-full border px-3 text-sm ${
                here === ch ? 'border-wine-600 bg-wine-600 font-bold text-white' : 'border-line bg-surface text-ink'
              }`}
            >
              {CHANNEL_LABEL[ch]}
            </button>
          ))}
        </div>
      </fieldset>

      {!hasItems && (
        <div className="mt-4">
          <CameraCapture disabled={busy} onCapture={(f) => void onFile(f, false)} />
          <label className="mt-2 flex min-h-11 cursor-pointer items-center justify-center gap-1 rounded-2xl border border-wine-300 text-sm font-medium text-wine-700">
            <span aria-hidden="true">🖼️</span> 갤러리에서 고르기
            <input
              type="file"
              accept="image/*"
              aria-label="진열대 사진 선택"
              disabled={busy}
              className="hidden"
              onChange={(e) => pick(e, false)}
            />
          </label>
          <p className="mt-2 px-1 text-xs text-faint">진열대 사진만 AI 회사로 보내고, 내 기록은 보내지 않아요</p>
        </div>
      )}

      {busy && (
        <p role="status" className="mt-4 rounded-2xl bg-wine-50 p-4 text-sm font-medium text-wine-700">
          <span aria-hidden="true">🔍</span> 진열대 읽는 중…
        </p>
      )}

      {error && (
        <div className="mt-4 rounded-2xl bg-red-50 p-4 text-sm text-red-600">
          {error.message}
          {error.showSettingsLink && (
            <Link to="/settings/ai" className="mt-2 block font-medium underline">
              AI 키 설정 열기
            </Link>
          )}
        </div>
      )}

      {notice && <div className="mt-4 rounded-2xl bg-amber-50 p-4 text-sm text-amber-800">{notice}</div>}

      {hasItems && (
        <>
          {noPrices && <div className="mt-4 rounded-2xl bg-amber-50 p-4 text-sm text-amber-800">{NO_PRICES}</div>}

          <section className="mt-6" aria-labelledby="aisle-picks">
            <h2 id="aisle-picks" className="px-1 text-lg font-bold">
              <span aria-hidden="true">🎯</span> 살 만한 술
            </h2>
            {entries !== null && !taste.hasSignal && (
              <p className="mt-1 px-1 text-sm text-muted">
                지금은 가격으로만 골랐어요. 취향 테스트를 하면 취향도 같이 봐요 ·{' '}
                <Link to="/onboarding" className="font-medium text-wine-700 underline">
                  취향 테스트
                </Link>
              </p>
            )}
            {picks.length === 0 ? (
              <p className="mt-2 rounded-2xl bg-surface-2 p-4 text-sm text-muted">
                {taste.hasSignal
                  ? '취향과 가격이 함께 맞는 술을 찾지 못했어요. 아래 목록에서 골라보세요'
                  : '기록된 시세보다 싼 술을 찾지 못했어요. 아래 목록에서 비교해 보세요'}
              </p>
            ) : (
              <ul className="mt-2 space-y-3">
                {picks.map((r) => (
                  <PickCard key={r.index} row={r} now={now} />
                ))}
              </ul>
            )}
          </section>

          <section className="mt-6" aria-labelledby="aisle-all">
            <h2 id="aisle-all" className="px-1 text-lg font-bold">
              매대 전체 ({rows.length})
            </h2>
            {GROUPS.map(({ kinds, title }) => {
              const group = rows.filter((r) => kinds.includes(r.item.kind))
              if (group.length === 0) return null
              return (
                <div key={title} className="mt-3">
                  <h3 className="px-1 text-xs font-bold text-muted">{title}</h3>
                  <ul className="mt-1 divide-y divide-line rounded-2xl bg-surface shadow-sm">
                    {group.map((r) => (
                      <ShelfRow
                        key={r.index}
                        row={r}
                        expanded={openRows.has(r.index)}
                        onToggle={() => toggleRow(r.index)}
                        now={now}
                      />
                    ))}
                  </ul>
                </div>
              )
            })}
          </section>

          {adding && !atLimit && (
            <div className="mt-6 space-y-2">
              <CameraCapture disabled={busy} onCapture={(f) => void onFile(f, true)} />
              <label className="flex min-h-11 cursor-pointer items-center justify-center gap-1 rounded-2xl border border-wine-300 text-sm font-medium text-wine-700">
                <span aria-hidden="true">🖼️</span> 갤러리에서 고르기
                <input
                  type="file"
                  accept="image/*"
                  aria-label="옆 칸 사진 선택"
                  disabled={busy}
                  className="hidden"
                  onChange={(e) => pick(e, true)}
                />
              </label>
            </div>
          )}

          <div className="mt-6 flex gap-2">
            {!atLimit &&
              (adding ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setAdding(false)}
                  className="flex-1 rounded-2xl border border-wine-300 py-3 text-sm font-medium text-wine-700 disabled:opacity-50"
                >
                  옆 칸 찍기 취소
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setAdding(true)}
                  className="flex-1 rounded-2xl bg-wine-600 py-3 text-sm font-bold text-white disabled:opacity-50"
                >
                  <span aria-hidden="true">📷</span> 옆 칸 더 찍기
                </button>
              ))}
            <button
              type="button"
              disabled={busy}
              onClick={reset}
              className="flex-1 rounded-2xl border border-wine-300 py-3 text-sm font-medium text-wine-700 disabled:opacity-50"
            >
              다시 찍기
            </button>
          </div>
          {atLimit && (
            <p className="mt-3 px-1 text-xs text-muted">
              한 번에 사진 {AISLE_MAX_SHOTS}장, 상품 {AISLE_TOTAL_LIMIT}개까지 볼 수 있어요
            </p>
          )}

          <div className="mt-4 space-y-1 px-1 text-xs text-faint">
            {here ? (
              savedCount > 0 && <p>찍은 가격 {savedCount}개를 이 기기에 기억해 다음 비교에 써요</p>
            ) : (
              <p>매장을 고르면 찍은 가격을 이 기기에 기억해 다음 비교에 써요</p>
            )}
            {storedCount > 0 && (
              <button type="button" onClick={forgetSeen} className="min-h-9 font-medium underline">
                기억한 가격 지우기
              </button>
            )}
            <p>AI가 읽은 결과라 이름·가격이 틀릴 수 있어요. 시세는 참고용이며 매장별로 다를 수 있어요.</p>
            <p>주류는 온라인 결제 후 매장 픽업(스마트오더)만 가능해요</p>
          </div>
        </>
      )}
    </div>
  )
}
