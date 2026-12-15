import { useState } from 'react'
import type { BarInventoryItem } from '../../types'

export default function BarAmountField({ item, save }: {
  item: BarInventoryItem
  save: (id: string, amount: number | null) => Promise<void>
}) {
  const [value, setValue] = useState(item.remaining_ml?.toString() ?? '')
  const [error, setError] = useState('')

  async function commit() {
    const amount = value.trim() === '' ? null : Number(value)
    if (amount !== null && (!Number.isFinite(amount) || amount < 1 || amount > 10000)) {
      setError('1~10000ml 사이로 입력해 주세요. 다 썼다면 재료를 삭제해 주세요.')
      return
    }
    try {
      await save(item.id, amount)
      setError('')
    } catch {
      setError('남은 양을 저장하지 못했어요.')
    }
  }

  return (
    <label className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">
      남은 양
      <input type="number" inputMode="decimal" min="1" max="10000" step="any"
        aria-label={`${item.ingredient_id} 남은 양 ml`}
        value={value} onChange={(event) => setValue(event.target.value)}
        onBlur={() => void commit()} className="w-24 rounded-lg bg-surface-2 px-2 py-2 text-ink" />
      ml <span>비우면 잔 수는 계산하지 않아요.</span>
      {error && <span role="alert" className="w-full text-red-600">{error}</span>}
    </label>
  )
}
