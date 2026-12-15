import { usePersonalPhotos } from '../../stores/usePersonalPhotos'
import { useState } from 'react'
import type { SpiritCategory, WineType } from '../../types'
import BottleArt from './BottleArt'

// 이미지 결정: 오픈 이미지(image_url) 있으면 사진, 없으면 절차적 병 아트 폴백.
// 사진 로드 실패 시에도 아트로 폴백(깨진 이미지 방지). lazy + blur-in.
export default function BeverageImage({
  id,
  kind,
  category,
  name,
  abv,
  imageUrl,
  className,
}: {
  id: string
  kind: 'wine' | 'spirit' | 'cocktail'
  category: WineType | SpiritCategory | 'cocktail'
  name: string
  abv?: number
  imageUrl?: string | null
  className?: string
}) {
  const personal = usePersonalPhotos((photos) => photos[kind + ':' + id])
  const src = personal ?? imageUrl
  const [failed, setFailed] = useState<string>()
  if (src && src !== failed) {
    return (
      <img
        src={src}
        alt={name}
        loading="lazy"
        onError={() => setFailed(src)}
        className={`${kind === 'spirit' || kind === 'wine' ? 'object-contain bg-surface-2' : 'object-cover'} ${className ?? ''}`}
      />
    )
  }
  return (
    <BottleArt id={id} kind={kind} category={category} label={name} abv={abv} className={className} />
  )
}
