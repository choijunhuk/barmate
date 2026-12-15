import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { matchAll } from '../../lib/canMake'
import { formatKrw } from '../../components/ui/WineCard'
import { useBarStore } from '../../stores/useBarStore'

export default function PurchaseSimulator({ picks, onAdd, onRemove, onReset }: { picks: string[]; onAdd: (id: string) => void; onRemove: (id: string) => void; onReset: () => void }) {
  const bar = useBarStore()
  const [next, setNext] = useState('')
  const owned = new Set(bar.inventory.map((item) => item.ingredient_id))
  const effectivePicks = picks.filter((id) => !owned.has(id))
  const available = bar.ingredients.filter((item) => !item.is_pantry_item && !owned.has(item.id) && !effectivePicks.includes(item.id))
  const chosen = effectivePicks.map((id) => bar.ingredients.find((item) => item.id === id)).filter((item) => item !== undefined)
  const selectableNext = available.some((item) => item.id === next) ? next : ''
  const base = useMemo(() => new Set(matchAll(bar.canMakeContext()).filter((m) => (m.status === 'ready' || m.status === 'emergency')).map((m) => m.cocktail.id)), [bar])
  const unlocked = useMemo(() => {
    if (!effectivePicks.length) return []
    const ctx = bar.canMakeContext()
    for (const id of effectivePicks) ctx.ownedIngredientIds.add(id)
    return matchAll(ctx).filter((m) => m.status === 'ready' && !base.has(m.cocktail.id)).map((m) => m.cocktail)
  }, [bar, base, effectivePicks])
  const known = chosen.reduce((total, item) => total + (item.avg_price_krw ?? 0), 0)
  const incomplete = chosen.some((item) => item.avg_price_krw === null)

  return (
    <div className="mt-4 rounded-2xl bg-surface-2 p-3 text-sm" aria-label="구매 시뮬레이션">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">구매 시뮬레이션</h3>
        <button type="button" className="min-h-10 text-xs underline" onClick={() => { setNext(''); onReset() }}>초기화</button>
      </div>
      <p className="text-xs text-muted">가상으로 재료를 더해 비교해요. 실제 보유 목록에는 저장되지 않아요.</p>
      <div className="mt-2 flex gap-2">
        <select aria-label="가상 구매 재료" className="min-h-11 min-w-0 flex-1 rounded-xl bg-surface px-2" value={selectableNext} onChange={(event) => setNext(event.target.value)}>
          <option value="">구매할 재료 선택</option>
          {available.map((item) => <option key={item.id} value={item.id}>{item.name_ko}</option>)}
        </select>
        <button type="button" disabled={!selectableNext} className="min-h-11 rounded-xl bg-wine-600 px-3 text-white disabled:opacity-40"
          onClick={() => { onAdd(selectableNext); setNext('') }}>추가</button>
      </div>
      {chosen.length > 0 && (
        <>
          <div className="mt-2 flex flex-wrap gap-2">
            {chosen.map((item) => <button key={item.id} type="button" className="rounded-full bg-surface px-3 py-2"
              onClick={() => onRemove(item.id)}>{item.name_ko} ×</button>)}
          </div>
          <p className="mt-2 font-semibold">새로 만들 수 있는 칵테일 +{unlocked.length}종</p>
          <p className="text-xs text-muted">{incomplete ? `확인된 가격 합계 ${formatKrw(known)} · 일부 시세 미집계` : `예상 구매가 ${formatKrw(known)}`}</p>
          <div className="mt-2 max-h-52 overflow-y-auto">
            {unlocked.map((drink) => <Link key={drink.id} to={`/cocktail/${drink.id}`} className="block border-t border-line py-2">{drink.name_ko} ›</Link>)}
          </div>
        </>
      )}
    </div>
  )
}
