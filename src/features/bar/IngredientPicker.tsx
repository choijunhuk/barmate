import { useId, useMemo, useRef, useState } from 'react'
import { EXTRA_GROUP, groupIngredients } from '../../lib/ingredientGroups'
import { useBarStore } from '../../stores/useBarStore'

// 재료 고르기 — 가나다순 묶음에서 초성으로 건너뛰거나 이름·브랜드로 검색한다
export default function IngredientPicker({ label, value, onChange, placeholder, clearLabel, alcoholOnly = false, disabled = false }: {
  label: string
  value: string
  onChange: (id: string) => void
  placeholder: string
  clearLabel?: string
  alcoholOnly?: boolean
  disabled?: boolean
}) {
  const ingredients = useBarStore((s) => s.ingredients)
  const inventory = useBarStore((s) => s.inventory)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const list = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const panelId = useId()
  const current = ingredients.find((i) => i.id === value)
  const owned = new Set(inventory.map((i) => i.ingredient_id))
  const groups = useMemo(
    () => open ? groupIngredients(alcoholOnly ? ingredients.filter((i) => i.type === 'spirit' || i.type === 'liqueur') : ingredients, query) : [],
    [open, alcoholOnly, ingredients, query],
  )

  function close() {
    setOpen(false)
    setQuery('')
    trigger.current?.focus()
  }

  function pick(id: string) {
    onChange(id)
    close()
  }

  function jump(key: string) {
    const target = [...(list.current?.querySelectorAll<HTMLElement>('[data-group]') ?? [])].find((el) => el.dataset.group === key)
    if (list.current && target) list.current.scrollTop = target.offsetTop
  }

  return (
    <div onKeyDown={(e) => { if (open && e.key === 'Escape') { e.stopPropagation(); close() } }}>
      <button ref={trigger} type="button" disabled={disabled} aria-expanded={open} aria-controls={panelId}
        aria-label={`${label}: ${current?.name_ko ?? placeholder}`}
        onClick={() => open ? close() : setOpen(true)}
        className="mt-1 flex min-h-11 w-full items-center justify-between gap-2 rounded-xl bg-surface-2 px-3 text-left text-sm text-ink disabled:opacity-50">
        <span className={current ? '' : 'text-muted'}>{current?.name_ko ?? placeholder}</span>
        <span aria-hidden="true" className="text-xs text-faint">{open ? '▲' : '▼'}</span>
      </button>
      {open && (
        <div id={panelId} className="mt-1 rounded-xl border border-line bg-surface p-2">
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label={`${label} 검색`}
            placeholder="이름·초성 검색 (예: 럼, ㄹ)"
            className="min-h-11 w-full rounded-lg bg-surface-2 px-3 text-base text-ink outline-none" />
          {!query && (
            <div className="mt-2 flex flex-wrap gap-1" role="group" aria-label="초성으로 이동">
              {groups.filter((g) => g.key !== EXTRA_GROUP).map((g) => (
                <button key={g.key} type="button" onClick={() => jump(g.key)}
                  className="min-h-9 min-w-9 rounded-lg bg-surface-2 px-2 text-sm font-semibold text-ink">{g.key}</button>
              ))}
            </div>
          )}
          <div ref={list} className="relative mt-2 max-h-72 overflow-y-auto overscroll-contain">
            {clearLabel && !query && (
              <button type="button" onClick={() => pick('')} className="min-h-11 w-full px-3 text-left text-sm text-muted">{clearLabel}</button>
            )}
            {groups.map((g) => (
              <section key={g.key} data-group={g.key} aria-label={g.key}>
                <h3 className="sticky top-0 border-b border-line bg-surface px-3 py-1 text-xs font-bold text-wine-700 dark:text-wine-300">{g.key}</h3>
                {g.items.map((i) => (
                  <button key={i.id} type="button" aria-pressed={i.id === value} onClick={() => pick(i.id)}
                    className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 text-left text-sm text-ink aria-pressed:bg-wine-600 aria-pressed:text-white">
                    {i.name_ko}
                    {owned.has(i.id) && <span className="shrink-0 text-xs opacity-70">보유 중</span>}
                  </button>
                ))}
              </section>
            ))}
            {!groups.length && <p className="px-3 py-3 text-sm text-muted">찾는 종류가 없어요. ‘기타 술’이나 ‘기타 리큐어’를 골라 주세요.</p>}
          </div>
        </div>
      )}
    </div>
  )
}
