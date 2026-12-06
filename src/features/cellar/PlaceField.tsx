import { useRef, useState } from 'react'
import type { BarPlace } from '../../types'
import { BAR_KIND_LABEL } from '../../lib/barPlace'
import { getPositionIfGranted } from '../../lib/geo'
import { getKakaoKey } from '../../lib/kakao'
import { searchBarsByKeyword, toBarPlace } from '../../lib/places'
import type { NearbyBar } from '../../lib/places'

type Status = 'idle' | 'loading' | 'done' | 'error'

export default function PlaceField({
  value,
  onChange,
}: {
  value: BarPlace | null
  onChange: (place: BarPlace | null) => void
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<NearbyBar[]>([])
  const [status, setStatus] = useState<Status>('idle')
  const requestId = useRef(0)
  const inFlight = useRef(false)
  const blank = query.trim() === ''

  if (!value && !getKakaoKey()) return null

  async function search() {
    if (blank || inFlight.current) return
    const id = ++requestId.current
    inFlight.current = true
    setStatus('loading')
    try {
      const found = await searchBarsByKeyword(query, await getPositionIfGranted())
      if (id !== requestId.current) return
      setResults(found)
      setStatus('done')
    } catch {
      if (id !== requestId.current) return
      setResults([])
      setStatus('error')
    } finally {
      if (id === requestId.current) inFlight.current = false
    }
  }

  function close() {
    requestId.current++
    inFlight.current = false
    setOpen(false)
    setQuery('')
    setResults([])
    setStatus('idle')
  }

  return (
    <div className="mt-2">
      <p className="text-xs text-muted">
        어디서 마셨나요? <span className="text-faint">(선택)</span>
      </p>
      {value ? (
        <div className="mt-1 flex items-center justify-between rounded-xl bg-surface p-3">
          <span className="text-sm font-semibold">📍 {value.name}</span>
          <button
            type="button"
            onClick={() => onChange(null)}
            aria-label="장소 지우기"
            className="text-xs text-faint"
          >
            ✕
          </button>
        </div>
      ) : !open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-1 rounded-full border border-wine-200 px-3 py-1 text-xs font-medium text-wine-700"
        >
          바 찾기
        </button>
      ) : (
        <div className="mt-1">
          <div className="flex gap-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  void search()
                }
              }}
              aria-label="바 이름 검색"
              placeholder="바 이름 (예: 와인바)"
              className="min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 py-2 text-sm"
            />
            <button
              type="button"
              onClick={() => void search()}
              disabled={blank || status === 'loading'}
              className="rounded-xl bg-wine-600 px-3 text-sm font-bold text-white disabled:opacity-50"
            >
              검색
            </button>
            <button type="button" onClick={close} className="text-xs text-faint">
              닫기
            </button>
          </div>
          {status === 'error' && (
            <p className="mt-2 text-xs text-red-500">바를 찾지 못했어요. 다시 시도해 주세요</p>
          )}
          {status === 'done' && results.length === 0 && (
            <p className="mt-2 text-xs text-muted">검색 결과가 없어요</p>
          )}
          {results.map((bar) => (
            <button
              key={bar.kakao_id}
              type="button"
              onClick={() => {
                onChange(toBarPlace(bar))
                close()
              }}
              className="mt-1 block w-full rounded-lg bg-surface px-3 py-2 text-left text-sm"
            >
              {bar.name} · {BAR_KIND_LABEL[bar.kind]} · {bar.address}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
