import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { Spirit } from '../../types'
import { spiritIngredientId } from '../../lib/spiritIngredient'
import { brandLabel } from '../../lib/barNames'
import { useBarStore } from '../../stores/useBarStore'

export default function AddBottle({ spirit }: { spirit: Spirit }) {
  const { ingredients, inventory, addItem } = useBarStore()
  const [choice, setChoice] = useState(() => spiritIngredientId(spirit) ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const label = brandLabel(spirit.name_ko, ingredients.find((i) => i.id === choice))
  const owned = inventory.some((item) => item.ingredient_id === choice && (item.label ?? '') === label)
  async function add() {
    setBusy(true)
    setError(false)
    try {
      await addItem(choice, label)
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="mt-4 rounded-2xl border border-line bg-surface p-4">
      <label className="text-sm font-semibold">내 바에서 사용할 재료
        <select className="mt-2 min-h-11 w-full rounded-xl bg-surface-2 px-3 text-ink" value={choice}
          disabled={busy} onChange={(e) => { setChoice(e.target.value); setError(false) }}>
          <option value="">병 라벨을 보고 재료를 선택하세요</option>
          {ingredients.map((i) => <option key={i.id} value={i.id}>{i.name_ko} · {i.name_en}</option>)}
        </select>
      </label>
      {owned ? <Link to="/bar" className="mt-2 block py-2 text-sm font-semibold text-wine-700 dark:text-wine-300">보유 중 · 내 바에서 추천 보기 ›</Link> : (
        <button type="button" disabled={busy || !choice} onClick={() => void add()}
          className="mt-2 min-h-11 w-full rounded-xl bg-wine-600 text-sm font-semibold text-white disabled:opacity-50">
          {busy ? '등록 중…' : '이 재료로 내 바에 추가'}
        </button>
      )}
      {error && <p role="alert" className="text-sm text-muted">저장하지 못했어요. 다시 시도해 주세요.</p>}
    </section>
  )
}
