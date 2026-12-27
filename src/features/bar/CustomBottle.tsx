import { useState } from 'react'
import IngredientPicker from './IngredientPicker'

// 검색에 없는 술 — 친 이름 그대로, 종류만 골라 등록한다
export default function CustomBottle({ name, busy, onAdd }: { name: string; busy: boolean; onAdd: (ingredientId: string) => void }) {
  const [kind, setKind] = useState('')
  return (
    <details className="mt-2 rounded-xl bg-surface px-4 py-2.5 text-sm shadow-sm">
      <summary className="cursor-pointer font-semibold text-ink">찾는 술이 없나요? ‘{name}’ 직접 추가</summary>
      <IngredientPicker label="종류" value={kind} placeholder="종류를 골라 주세요" alcoholOnly disabled={busy} onChange={setKind} />
      <button type="button" disabled={busy || !kind} onClick={() => onAdd(kind)}
        className="mt-2 min-h-11 w-full rounded-xl bg-wine-700 text-sm font-bold text-white disabled:opacity-40">
        이 이름으로 등록
      </button>
    </details>
  )
}
