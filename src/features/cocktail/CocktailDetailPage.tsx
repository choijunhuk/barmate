import PersonalPhoto from '../../components/ui/PersonalPhoto'
import { usePersonalPhotos } from '../../stores/usePersonalPhotos'
import ExternalPhoto from '../../components/ui/ExternalPhoto'
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import type { RecipeUnit } from '../../types'
import { buildShoppingList, matchCocktail, scaleAmount } from '../../lib/canMake'
import { formatKrw } from '../../components/ui/WineCard'
import { DetailSkeleton, ErrorState } from '../../components/ui/states'
import { DetailHeader } from '../../components/ui/DetailHeader'
import PersonalRating from '../../components/ui/PersonalRating'
import BeverageImage from '../../components/ui/BeverageImage'
import ImageAttribution, { useBeverageImage } from '../../components/ui/ImageAttribution'
import { useBarStore } from '../../stores/useBarStore'
import { useWineStore } from '../../stores/useWineStore'
import { TECHNIQUE_ICON, TECHNIQUE_LABEL } from './CocktailCard'
import { barServings } from '../../lib/barServings'
import { data } from '../../lib/data'

const UNIT_LABEL: Record<RecipeUnit, string> = {
  ml: 'ml',
  dash: '대시',
  piece: '개',
  tsp: '티스푼',
  filled: '잔 채우기',
  barspoon: '바 스푼',
  g: 'g',
  sprig: '줄기',
  leaf: '잎',
  slice: '조각',
  drop: '방울',
}

// 지거 없을 때 계량법: ml → 생활 도구 환산
function homeMeasure(amountMl: number): string {
  if (amountMl >= 45) return `소주잔 약 ${(amountMl / 50).toFixed(1)}잔`
  if (amountMl >= 15) return `밥숟가락 약 ${Number((amountMl / 15).toFixed(1))}술`
  return amountMl >= 0.5 ? `티스푼 약 ${Number((amountMl / 5).toFixed(1))}술` : '계량 스포이드 사용'
}

const TECHNIQUE_GUIDE: Record<string, string> = {
  build: '잔에 얼음을 채우고 재료를 순서대로 부은 뒤 가볍게 한 번 저어주세요.',
  shake: '셰이커(없으면 밀폐 텀블러)에 얼음과 재료를 넣고 10~15초 세게 흔들어 걸러 따르세요.',
  stir: '믹싱 글라스(없으면 컵)에 얼음과 재료를 넣고 바 스푼으로 30초쯤 차분히 저어 걸러 따르세요.',
  blend: '블렌더에 얼음과 재료를 넣고 곱게 갈아주세요.',
  muddle: '잔에서 허브나 과일을 가볍게 으깬 뒤 나머지 재료를 섞어 주세요.',
  layer: '재료가 섞이지 않도록 바 스푼 뒷면을 타고 천천히 부어 층을 만드세요.',
}

export default function CocktailDetailPage() {
  const { id } = useParams<{ id: string }>()
  const bar = useBarStore()
  const { pairings } = useWineStore()
  const wineStore = useWineStore()
  const [servings, setServings] = useState(1)
  const [homeMode, setHomeMode] = useState(false)
  const personalPhoto = usePersonalPhotos((photos) => photos['cocktail:' + id])
  const heroImage = useBeverageImage(id ? { kind: 'cocktail', id } : null)

  useEffect(() => {
    void bar.load()
    void wineStore.load()
  }, [bar, wineStore])

  const cocktail = bar.cocktails.find((c) => c.id === id)
  const rows = useMemo(
    () =>
      bar.recipes
        .filter((r) => r.cocktail_id === id)
        .sort((a, b) => a.sort_order - b.sort_order),
    [bar.recipes, id],
  )
  const ingredientById = useMemo(
    () => new Map(bar.ingredients.map((i) => [i.id, i])),
    [bar.ingredients],
  )
  const match = useMemo(
    () => (cocktail && bar.loaded ? matchCocktail(cocktail, bar.canMakeContext()) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cocktail, bar.loaded, bar.inventory],
  )
  const shopping = useMemo(
    () => (cocktail && bar.loaded ? buildShoppingList([cocktail.id], bar.canMakeContext()) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cocktail, bar.loaded, bar.inventory],
  )
  const remainingServings = useMemo(
    () => match && data.mode === 'local'
      ? barServings(match, rows, bar.ingredients, bar.inventory) : null,
    [match, rows, bar.ingredients, bar.inventory],
  )
  const owned = useMemo(
    () => new Set(bar.inventory.map((i) => i.ingredient_id)),
    [bar.inventory],
  )
  const subByOriginal = useMemo(() => {
    const map = new Map<string, typeof bar.substitutions>()
    for (const s of bar.substitutions) {
      if (!map.has(s.original_id)) map.set(s.original_id, [])
      map.get(s.original_id)!.push(s)
    }
    return map
  }, [bar.substitutions])

  // 칵테일 안주 페어링 (spirit_pairings에 cocktail_id로 등록된 것)
  const foods = useMemo(
    () => pairings.filter((p) => p.cocktail_id === id).slice(0, 4),
    [pairings, id],
  )

  if (!bar.loaded) return <DetailSkeleton />
  if (!cocktail) return <ErrorState message="칵테일을 찾을 수 없어요" />

  return (
    <div className="p-4">
      <DetailHeader fallback="/cocktails" />
      <div className="rounded-3xl bg-gradient-to-b from-wine-50 to-surface p-5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-full bg-surface px-2.5 py-1 text-[11px] shadow-sm">
            {TECHNIQUE_ICON[cocktail.technique]} {TECHNIQUE_LABEL[cocktail.technique]}
          </span>
          <span className="rounded-full bg-surface px-2.5 py-1 text-[11px] shadow-sm">
            🥃 {cocktail.glass_type}
          </span>
          <span className="rounded-full bg-surface px-2.5 py-1 text-[11px] shadow-sm">
            도수 약 {cocktail.abv_estimate}%
          </span>
          <span className="rounded-full bg-surface px-2.5 py-1 text-[11px] shadow-sm">
            난이도 {'★'.repeat(cocktail.difficulty)}
          </span>
        </div>
        <h1 className="font-display mt-2 text-xl font-semibold">{cocktail.name_ko}</h1>
        {cocktail.name_en !== cocktail.name_ko && <p className="text-sm text-faint">{cocktail.name_en}</p>}
        <BeverageImage
          id={cocktail.id}
          kind="cocktail"
          category="cocktail"
          name={cocktail.name_ko}
          imageUrl={heroImage?.url ?? cocktail.image_url}
          className="mt-3 h-48 w-full rounded-2xl"
        />
        {!personalPhoto && <ImageAttribution image={heroImage} />}
        <PersonalPhoto key={"personal-" + cocktail.id} kind="cocktail" id={cocktail.id} hasOriginal={Boolean(heroImage?.url || cocktail.image_url)} />
        {!personalPhoto && !heroImage && !cocktail.image_url && <ExternalPhoto key={cocktail.id} kind="cocktail" item={cocktail} />}
        <p className="mt-2 text-sm text-ink">{cocktail.description_ko}</p>
        {cocktail.story_ko && (
          <p className="mt-2 rounded-xl bg-surface/70 px-3 py-2 text-xs text-muted">
            💬 {cocktail.story_ko}
          </p>
        )}
      </div>

      <PersonalRating kind="cocktail" id={cocktail.id} />
      {remainingServings !== null && (
        <p className="mt-3 rounded-xl bg-surface-2 px-4 py-3 text-sm text-ink" role="status">
          기록한 잔량으로 {remainingServings}잔 가능
        </p>
      )}

      <section className="mt-5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-base font-bold text-ink">🧾 재료</h2>
          <div className="flex items-center gap-1.5">
            {[1, 2, 4].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setServings(n)}
                className={`rounded-full px-3 py-1 text-xs font-medium ${
                  servings === n ? 'bg-wine-600 text-white' : 'bg-surface-2 text-muted'
                }`}
              >
                {n}잔
              </button>
            ))}
          </div>
        </div>

        <label className="mt-2 flex items-center gap-2 px-1 text-xs text-muted">
          <input
            type="checkbox"
            checked={homeMode}
            onChange={(e) => setHomeMode(e.target.checked)}
          />
          지거 없어요 (소주잔·숟가락 계량)
        </label>

        <div className="mt-2 overflow-hidden rounded-2xl border border-line bg-surface">
          {rows.map((row, i) => {
            const ing = ingredientById.get(row.ingredient_id)
            const has = ing?.is_pantry_item || owned.has(row.ingredient_id)
            const amount = scaleAmount(row, servings)
            const subs = !has ? (subByOriginal.get(row.ingredient_id) ?? []) : []
            return (
              <div
                key={row.ingredient_id}
                className={`px-4 py-3 text-sm ${i > 0 ? 'border-t border-line' : ''}`}
              >
                <div className="flex items-center justify-between gap-2">
                  {/* ⬜ 이모지는 글꼴마다 보라색 네모로 그려져 "없음"으로 안 읽혀서 직접 그린 표시를 쓴다 */}
                  <span className={`flex min-w-0 items-center gap-2 ${has ? '' : 'text-faint'}`}>
                    <span
                      aria-hidden="true"
                      className={`grid h-4 w-4 shrink-0 place-items-center rounded-full text-[10px] leading-none font-bold ${
                        has ? 'bg-cat-cocktail text-white' : 'border-[1.5px] border-faint/50'
                      }`}
                    >
                      {has ? '✓' : null}
                    </span>
                    <span>
                      <span className="sr-only">{has ? '가진 재료: ' : '없는 재료: '}</span>
                      {ing?.name_ko ?? row.ingredient_id}
                      {row.is_optional && (
                        <span className="ml-1 text-[10px] text-faint">(선택)</span>
                      )}
                    </span>
                  </span>
                  <span className="shrink-0 text-muted">
                    {row.unit === 'filled'
                      ? '잔 채우기'
                      : `${amount}${UNIT_LABEL[row.unit]}`}
                    {homeMode && row.unit === 'ml' && (
                      <span className="ml-1 text-[10px] text-wine-600">
                        ≈ {homeMeasure(amount)}
                      </span>
                    )}
                  </span>
                </div>
                {subs.length > 0 && (
                  <p className="mt-1 text-[11px] text-amber-700">
                    🔄 대체:{' '}
                    {subs
                      .slice(0, 2)
                      .map(
                        (s) =>
                          `${ingredientById.get(s.substitute_id)?.name_ko ?? s.substitute_id} (${s.ratio_note}${s.note_ko ? ', ' + s.note_ko : ''})`,
                      )
                      .join(' / ')}
                  </p>
                )}
              </div>
            )
          })}
        </div>
      </section>

      <section className="mt-4 rounded-2xl bg-surface-2 p-4">
        <h2 className="text-base font-bold text-ink">
          {TECHNIQUE_ICON[cocktail.technique]} 만드는 법
        </h2>
        {cocktail.steps_ko?.length ? (
          <ol className="mt-2 list-decimal space-y-2 pl-5 text-sm text-muted">
            {cocktail.steps_ko.map((step) => <li key={step}>{step}</li>)}
          </ol>
        ) : (
          <div className="mt-2 space-y-2 text-sm text-muted">
            <p>{TECHNIQUE_GUIDE[cocktail.technique]}</p>
            {rows.some((r) => r.is_optional) && (
              <p>가니시 {rows.filter((r) => r.is_optional).map((r) => ingredientById.get(r.ingredient_id)?.name_ko).filter(Boolean).join(', ')}</p>
            )}
          </div>
        )}
        {cocktail.source_url && (
          <div className="mt-2 flex flex-wrap items-center gap-x-3">
            <a className="inline-flex min-h-11 items-center text-sm font-medium text-wine-700 underline" href={cocktail.source_url} target="_blank" rel="noreferrer">
              원본 레시피 보기
            </a>
            <a className="inline-flex min-h-11 items-center text-xs text-muted underline" href="/licenses/bar-assistant.txt" target="_blank" rel="noreferrer">
              Bar Assistant 데이터 라이선스
            </a>
          </div>
        )}
      </section>

      {match && match.status !== 'ready' && shopping && shopping.items.length > 0 && (
        <section className="mt-4 rounded-2xl border border-wine-100 bg-wine-50/50 p-4">
          <h2 className="text-sm font-bold text-wine-800">🛒 쇼핑리스트</h2>
          <div className="mt-2 space-y-1">
            {shopping.items.map((item) => (
              <div key={item.ingredient.id} className="flex justify-between text-sm">
                <span>{item.ingredient.name_ko}</span>
                <span className="text-muted">
                  {item.lowestPrice !== null ? formatKrw(item.lowestPrice) : '가격 정보 없음'}
                </span>
              </div>
            ))}
          </div>
          <p className="mt-2 border-t border-wine-100 pt-2 text-right text-sm font-bold text-wine-800">
            셋업 총 {formatKrw(shopping.total)}
            {shopping.hasUnknownPrice && ' + α'}
          </p>
          <p className="text-right text-[10px] text-faint">시세는 참고용, 매장별 상이</p>
          <Link
            to="/stores"
            className="mt-2 block rounded-xl bg-wine-600 py-2.5 text-center text-sm font-bold text-white"
          >
            📍 픽업 매장 찾기
          </Link>
        </section>
      )}

      <Link
        to="/bars?kind=cocktail"
        className="mt-4 block rounded-2xl border border-wine-300 py-3 text-center text-sm font-medium text-wine-700"
      >
        <span aria-hidden="true">🍸</span> 바에서 마시기
      </Link>

      {foods.length > 0 && (
        <section className="mt-4">
          <h2 className="px-1 text-base font-bold text-ink">🍽️ 어울리는 안주</h2>
          <div className="mt-2 space-y-2">
            {foods.map((p) => (
              <div key={p.id} className="rounded-2xl bg-surface p-4 shadow-sm">
                <p className="font-semibold">{p.food_name_ko}</p>
                <p className="mt-0.5 text-xs text-muted">{p.reason_ko}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
