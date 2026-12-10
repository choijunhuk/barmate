import { useEffect, useState } from 'react'
import type { BeverageImage, BeverageRef } from '../../types'
import { data } from '../../lib/data'
import bundledImages from '../../data/seed/beverage_images.json'

// beverage_images를 한 번만 로드해 모듈 캐시 (로컬 모드는 [] 반환)
let cache: Promise<BeverageImage[]> | null = null
function loadImages(): Promise<BeverageImage[]> {
  if (!cache) cache = data.listBeverageImages()
    .then((remote) => [...remote, ...bundledImages as BeverageImage[]])
    .catch(() => bundledImages as BeverageImage[])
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
  if (!ref || img?.[`${ref.kind}_id`] !== ref.id) return null
  return img
}

// http(s) URL만 허용 — javascript:/data: 등 스킴 주입(저장형 XSS) 차단
function safeHttpUrl(url: string | null): string | null {
  if (!url) return null
  try {
    const u = new URL(url)
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null
  } catch {
    return null
  }
}

// 오픈 라이선스 이미지 출처 표기 — 법적 의무. 이미지가 있을 때만 렌더.
export default function ImageAttribution({ image }: { image: BeverageImage | null }) {
  if (!image || image.source === 'illustration') return null
  const author = image.author ?? 'Unknown'
  const sourceUrl = safeHttpUrl(image.source_page_url)
  const licenseUrl = safeHttpUrl(image.license_url)
  return (
    <p className="mt-1 text-[10px] text-faint">
      사진:{' '}
      {sourceUrl ? (
        <a href={sourceUrl} target="_blank" rel="noreferrer" className="underline">
          {author}
        </a>
      ) : (
        author
      )}{' '}
      ·{' '}
      {licenseUrl ? (
        <a href={licenseUrl} target="_blank" rel="noreferrer" className="underline">
          {image.license}
        </a>
      ) : (
        image.license
      )}{' '}
      (Wikimedia Commons)
    </p>
  )
}
