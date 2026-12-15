import { useState } from 'react'
import { labelPhoto } from '../../lib/labelPhoto'
import type { BeverageHit } from '../../lib/search'

export default function ExternalPhoto({ kind, item }: {
  kind: BeverageHit['kind']
  item: { id: string; name_ko: string }
}) {
  const [state, setState] = useState<'idle' | 'open' | 'failed'>('idle')
  const photo = labelPhoto(kind, item.id)
  if (!photo) return null
  return (
    <div className="mt-3 text-xs text-muted">
      {state === 'idle' ? (
        <button className="min-h-11 rounded-xl bg-surface px-4 text-sm font-semibold text-ink" onClick={() => setState('open')}>
          외부 사진 보기
        </button>
      ) : (
        <>
          {state === 'failed' ? <p role="status">사진을 불러오지 못했어요.</p> : (
            <img src={photo.url} referrerPolicy="no-referrer" alt={item.name_ko} className="h-52 w-full rounded-2xl bg-surface object-contain" onError={() => setState('failed')} />
          )}
          <a className="inline-flex min-h-11 items-center underline" href={photo.url} target="_blank" rel="noreferrer">원본 사진 열기 ↗</a>
        </>
      )}
      {kind === 'cocktail' && <p>사진 · {photo.credit} (Bar Assistant)</p>}
      {kind === 'wine' && <a href="https://world.openfoodfacts.org/terms-of-use" target="_blank" rel="noreferrer" className="block underline">{photo.credit}</a>}
      <p className="break-all">사진을 열면 {new URL(photo.url).hostname}에 연결돼요.</p>
    </div>
  )
}
