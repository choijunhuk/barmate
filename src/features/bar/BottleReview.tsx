import IngredientOptions from './IngredientOptions'

// 선반 사진·붙여넣은 목록에서 읽은 병들을 등록 전에 확인하는 표
export default function BottleReview({ title, rows, selected, onSelect, count, busy, onCancel, onSave }: {
  title: string
  rows: { name: string; unsure: boolean }[]
  selected: string[]
  onSelect: (next: string[]) => void
  count: number
  busy: boolean
  onCancel: () => void
  onSave: () => void
}) {
  return (
    <div className="mt-2 rounded-2xl border border-wine-100 bg-surface p-4">
      <p className="text-sm font-bold">{title}</p>
      <p className="mt-1 text-xs text-muted">병 이름 그대로 등록돼요. 잘못 읽은 재료만 바꿔 주세요. 이미 가진 병은 다시 등록하지 않아요.</p>
      {rows.map((row, i) => (
        <label key={i} className="mt-3 block text-sm">
          {row.name}
          {row.unsure && <span className="ml-2 text-xs text-amber-700 dark:text-amber-300">확인 필요</span>}
          <select className="mt-1 min-h-11 w-full rounded-xl bg-surface-2 px-2 text-ink"
            value={selected[i] ?? ''}
            onChange={(e) => onSelect(selected.map((v, index) => index === i ? e.target.value : v))}>
            <option value="">등록 안 함 · 직접 선택</option>
            <IngredientOptions />
          </select>
        </label>
      ))}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" onClick={onCancel} className="rounded-xl border border-line py-2 text-sm text-muted">취소</button>
        <button type="button" onClick={onSave} disabled={busy || count === 0}
          className="min-h-11 rounded-xl bg-wine-700 py-2 text-sm font-bold text-white disabled:opacity-40">
          {count}개 등록
        </button>
      </div>
    </div>
  )
}
