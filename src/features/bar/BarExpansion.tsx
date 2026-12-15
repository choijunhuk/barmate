import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { formatKrw } from '../../components/ui/WineCard'
import { barExpansions } from '../../lib/barExpansion'
import type { CocktailMatch } from '../../lib/canMake'
import PurchaseSimulator from './PurchaseSimulator'
import { useBarStore } from '../../stores/useBarStore'

export default function BarExpansion({ matches }: { matches: CocktailMatch[] }) {
  const ingredients = useBarStore((s) => s.ingredients)
  const substitutions = useBarStore((s) => s.substitutions)
  const [selectedCount, setCount] = useState<number>()
  const [liqueur, setLiqueur] = useState(false)
  const [value, setValue] = useState(false)
  const [picks, setPicks] = useState<string[]>([])
  const offers = useMemo(() => barExpansions(matches, ingredients, substitutions), [matches, ingredients, substitutions])
  const count = selectedCount ?? (offers.some((o) => o.bottles.length === 1) ? 1 : 2)
  const ranked = offers.filter(({ bottles, cost }) => bottles.length === count &&
    (!liqueur || bottles.some((b) => b.type === 'liqueur')) && (!value || cost !== null))
    .sort((a, b) => (value ? a.cost! / a.cocktails.length - b.cost! / b.cocktails.length : 0) ||
      b.cocktails.length - a.cocktails.length || (a.cost ?? Infinity) - (b.cost ?? Infinity))

  const seen = new Set<string>()
  const distinct = ranked.filter(({ cocktails }) => {
    const key = cocktails.map((c) => c.id).sort().join(':')
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })

  return (
    <section aria-label="홈바 확장 추천" className="mt-5 rounded-3xl border border-line bg-surface p-4">
      <h2 className="font-bold text-ink">홈바 확장 추천</h2>
      <p className="mt-1 text-xs text-muted">지금보다 몇 가지를 더 만들 수 있는지 비교해요. 같은 메뉴 조합은 한 번만 보여주고 비상 대체는 제외해요.</p>
      <div className="my-3 flex flex-wrap items-center gap-2 text-sm">
        {[1, 2].map((n) => (
          <button key={n} type="button" aria-pressed={count === n} onClick={() => setCount(n)}
            className="min-h-10 rounded-full bg-surface-2 px-3 aria-pressed:bg-wine-600 aria-pressed:text-white">
            {n === 1 ? '한 병' : '두 병'}
          </button>
        ))}
        <select aria-label="추천 정렬" className="ml-auto min-h-10 bg-surface text-ink" value={value ? 'value' : 'count'} onChange={(e) => setValue(e.target.value === 'value')}>
          <option value="count">추가 메뉴순</option>
          <option value="value">가성비순</option>
        </select>
        <label className="flex w-full items-center gap-2 py-1">
          <input type="checkbox" checked={liqueur} onChange={(e) => setLiqueur(e.target.checked)} />
          {count === 1 ? '리큐르만 보기' : '리큐르 포함 조합만 보기'}
        </label>
      </div>
      {value && <p className="pb-2 text-xs text-muted">시세가 있는 추천만 구매가 ÷ 추가 메뉴 수로 비교해요.</p>}
      {!ranked.length && <p className="text-sm text-muted">조건에 맞는 추천이 없어요. 보유한 주스와 믹서도 등록해 보세요.</p>}
      <PurchaseSimulator picks={picks} onAdd={(id) => setPicks((current) => [...current, id])} onRemove={(id) => setPicks((current) => current.filter((entry) => entry !== id))} onReset={() => setPicks([])} />
      {distinct.slice(0, 5).map(({ bottles, cocktails, cost }) => (
        <details key={bottles.map((b) => b.id).join(':')} className="border-t border-line py-3">
          <summary className="cursor-pointer text-sm font-semibold text-ink">
            <span className="float-right ml-2 text-wine-700 dark:text-wine-300">+{cocktails.length}종</span>
            {bottles.map((b) => b.name_ko).join(' + ')}
            <span className="mt-1 block text-xs font-normal text-muted">
              {cost ? `약 ${formatKrw(cost)} · 추가 1종당 ${formatKrw(Math.round(cost / cocktails.length))}` : '시세 미집계'}
            </span>
            <span className="mt-1 block truncate text-xs font-normal text-muted">{cocktails.slice(0, 3).map((c) => c.name_ko).join(' · ')}</span>
          </summary>
          <button type="button" onClick={() => setPicks(bottles.map((item) => item.id))} className="mt-2 min-h-10 rounded-xl bg-wine-600 px-3 text-xs font-semibold text-white">이 조합으로 시뮬레이션</button>
          {cocktails.map((c) => (
            <Link key={c.id} to={`/cocktail/${c.id}`} className="mt-1 block rounded-xl bg-surface-2 px-3 py-3 text-sm">{c.name_ko} ›</Link>
          ))}
        </details>
      ))}
    </section>
  )
}
