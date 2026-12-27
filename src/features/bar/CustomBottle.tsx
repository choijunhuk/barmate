import { useState } from 'react'
import IngredientOptions from './IngredientOptions'

// 검색에 없는 술 — 친 이름 그대로, 종류만 골라 등록한다
export default function CustomBottle({ name, busy, onAdd }: { name: string; busy: boolean; onAdd: (ingredientId: string) => void }) {
  const [kind, setKind] = useState('')
  return (
    <details className="mt-2 rounded-xl bg-surface px-4 py-2.5 text-sm shadow-sm">
      <summary className="cursor-pointer font-semibold text-ink">찾는 술이 없나요? ‘{name}’ 직접 추가</summary>
      <label className="mt-2 block text-xs text-muted">종류
        <select className="mt-1 min-h-11 w-full rounded-xl bg-surface-2 px-2 text-sm text-ink" value={kind}
          disabled={busy} onChange={(e) => setKind(e.target.value)}>
          <option value="">종류를 골라 주세요</option>
          <IngredientOptions alcoholOnly />
        </select>
      </label>
      <button type="button" disabled={busy || !kind} onClick={() => onAdd(kind)}
        className="mt-2 min-h-11 w-full rounded-xl bg-wine-700 text-sm font-bold text-white disabled:opacity-40">
        이 이름으로 등록
      </button>
    </details>
  )
}
