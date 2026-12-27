import { useState } from 'react'
import { newBottles, parseBottleList, PASTE_LIMIT } from '../../lib/bar'
import { brandLabel, type barNames } from '../../lib/barNames'
import { useBarStore } from '../../stores/useBarStore'
import BottleReview from './BottleReview'

// 메모장 술 목록을 붙여넣어 한 번에 등록 — AI 키 없이 별칭표로만 맞춘다
export default function PasteBottles({ names }: { names: ReturnType<typeof barNames> }) {
  const ingredients = useBarStore((s) => s.ingredients)
  const inventory = useBarStore((s) => s.inventory)
  const addItem = useBarStore((s) => s.addItem)
  const [text, setText] = useState('')
  const [rows, setRows] = useState<string[] | null>(null)
  const [selected, setSelected] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null)
  const byId = new Map(ingredients.map((i) => [i.id, i]))
  const picks = newBottles(
    (rows ?? []).map((name, i) => ({ id: selected[i] ?? '', label: brandLabel(name, byId.get(selected[i] ?? '')) })),
    inventory,
  )

  function read() {
    // 직접 골라야 하는 줄을 맨 위로 — 긴 목록에서 찾아 내려가지 않게
    const list = parseBottleList(text).map((name) => ({ name, id: names.guess(name) ?? '' }))
      .sort((a, b) => Number(!!a.id) - Number(!!b.id))
    setRows(list.map((row) => row.name))
    setSelected(list.map((row) => row.id))
    setMessage(null)
  }

  async function save() {
    setBusy(true)
    setMessage(null)
    try {
      for (const bottle of picks) await addItem(bottle.id, bottle.label)
      setMessage({ text: `${picks.length}개를 등록했어요.`, error: false })
      setRows(null)
      setText('')
    } catch {
      setMessage({ text: '일부를 저장하지 못했어요. 다시 누르면 남은 것만 등록해요.', error: true })
    } finally {
      setBusy(false)
    }
  }

  const unknown = selected.filter((id) => !id).length
  return (
    <details className="mt-3 rounded-2xl border border-line bg-surface px-4 py-3">
      <summary className="cursor-pointer text-sm font-semibold text-ink">📋 목록 붙여넣어 한 번에 등록</summary>
      {rows ? (
        <BottleReview
          title={`${rows.length}개를 읽었어요${unknown ? ` · ${unknown}개는 종류를 골라 주세요` : ''}`}
          rows={rows.map((name, i) => ({ name, unsure: !selected[i] }))}
          selected={selected}
          onSelect={setSelected}
          count={picks.length}
          busy={busy}
          onCancel={() => setRows(null)}
          onSave={() => void save()}
        />
      ) : (
        <>
          <label className="mt-2 block text-xs text-muted">한 줄에 한 병씩 적어 주세요. 한 번에 {PASTE_LIMIT}개까지 읽어요.
            <textarea value={text} onChange={(e) => { setText(e.target.value); setMessage(null) }} rows={5}
              placeholder={'미도리\n짐빔\n안동소주'}
              className="mt-1 w-full rounded-xl bg-surface-2 px-3 py-2 text-base text-ink outline-none" />
          </label>
          <button type="button" disabled={!parseBottleList(text).length} onClick={read}
            className="mt-1 min-h-11 w-full rounded-xl bg-wine-700 text-sm font-bold text-white disabled:opacity-40">
            목록 읽기
          </button>
        </>
      )}
      {message && <p role={message.error ? 'alert' : 'status'} className="mt-2 text-sm text-muted">{message.text}</p>}
    </details>
  )
}
