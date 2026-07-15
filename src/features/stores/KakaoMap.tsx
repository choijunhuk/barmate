import { useEffect, useRef } from 'react'
import type { Store } from '../../types'

// Kakao Maps SDK 동적 로드. VITE_KAKAO_MAP_KEY 없으면 이 컴포넌트는 렌더되지 않는다(부모에서 분기).
declare global {
  interface Window {
    kakao?: {
      maps: {
        load: (cb: () => void) => void
        Map: new (el: HTMLElement, opts: unknown) => unknown
        LatLng: new (lat: number, lng: number) => unknown
        Marker: new (opts: unknown) => { setMap: (map: unknown) => void }
        InfoWindow: new (opts: unknown) => { open: (map: unknown, marker: unknown) => void }
        event: { addListener: (target: unknown, type: string, cb: () => void) => void }
      }
    }
  }
}

let sdkPromise: Promise<void> | null = null

function loadSdk(appKey: string): Promise<void> {
  if (sdkPromise) return sdkPromise
  sdkPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${appKey}&autoload=false`
    script.onload = () => window.kakao!.maps.load(resolve)
    script.onerror = () => reject(new Error('Kakao Maps SDK 로드 실패'))
    document.head.appendChild(script)
  })
  return sdkPromise
}

interface Props {
  stores: Store[]
  center: { lat: number; lng: number }
  onSelect?: (storeId: string) => void
}

export default function KakaoMap({ stores, center, onSelect }: Props) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const key = import.meta.env.VITE_KAKAO_MAP_KEY as string | undefined
    if (!key || !ref.current) return
    let cancelled = false

    void loadSdk(key)
      .then(() => {
        if (cancelled || !ref.current || !window.kakao) return
        const { maps } = window.kakao
        const map = new maps.Map(ref.current, {
          center: new maps.LatLng(center.lat, center.lng),
          level: 6,
        })
        for (const store of stores) {
          const marker = new maps.Marker({
            map,
            position: new maps.LatLng(store.lat, store.lng),
            title: store.name,
          })
          marker.setMap(map)
          maps.event.addListener(marker, 'click', () => onSelect?.(store.id))
        }
      })
      .catch(() => {
        // SDK 로드 실패 → 지도 없이 리스트만 (부모 리스트가 항상 렌더됨)
      })

    return () => {
      cancelled = true
    }
  }, [stores, center, onSelect])

  return <div ref={ref} className="h-64 w-full rounded-2xl bg-surface-2" />
}
