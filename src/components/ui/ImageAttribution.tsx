import { useEffect, useState } from 'react'
import type { BeverageImage, BeverageRef } from '../../types'
import { data } from '../../lib/data'

// beverage_images를 한 번만 로드해 모듈 캐시 (로컬 모드는 [] 반환)
let cache: Promise<BeverageImage[]> | null = null
function loadImages(): Promise<BeverageImage[]> {
  if (!cache) cache = data.listBeverageImages().catch(() => [])
  return cache
}

export function useBeverageImage(ref: BeverageRef | null): BeverageImage | null {
  const [img, setImg] = useState<BeverageImage | null>(null)
  useEffect(() => {
    if (!ref) return
    let alive = true
    void loadImages().then((all) => {
      if (!alive) return
      const key = ref.kind === 'wine' ? 'wine_id' : ref.kind === 'spirit' ? 'spirit_id' : 'cocktail_id'
      setImg(all.find((i) => i[key] === ref.id) ?? null)
    })
    return () => {
      alive = false
    }
  }, [ref])
  return img
}

// 오픈 라이선스 이미지 출처 표기 — 법적 의무. 이미지가 있을 때만 렌더.
export default function ImageAttribution({ image }: { image: BeverageImage | null }) {
  if (!image || image.source === 'illustration') return null
  return (
    <p className="mt-1 text-[10px] text-faint">
      사진:{' '}
      {image.source_page_url ? (
        <a href={image.source_page_url} target="_blank" rel="noreferrer" className="underline">
          {image.author ?? 'Unknown'}
        </a>
      ) : (
        (image.author ?? 'Unknown')
      )}{' '}
      ·{' '}
      {image.license_url ? (
        <a href={image.license_url} target="_blank" rel="noreferrer" className="underline">
          {image.license}
        </a>
      ) : (
        image.license
      )}{' '}
      (Wikimedia Commons)
    </p>
  )
}
