import { useEffect, useRef } from 'react'
import { getKakaoKey, loadKakao } from '../lib/kakao'

export interface MapMarker {
  id: string
  lat: number
  lng: number
  title: string
}

interface Props {
  markers: MapMarker[]
  center: { lat: number; lng: number }
  onSelect?: (id: string) => void
}

// 부모는 markers/center/onSelect를 메모이즈해서 넘겨야 한다(바뀔 때마다 지도를 다시 만든다).
export default function KakaoMap({ markers, center, onSelect }: Props) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!getKakaoKey() || !ref.current) return
    let cancelled = false

    void loadKakao()
      .then((maps) => {
        if (cancelled || !ref.current) return
        const map = new maps.Map(ref.current, {
          center: new maps.LatLng(center.lat, center.lng),
          level: 6,
        })
        for (const m of markers) {
          const marker = new maps.Marker({
            map,
            position: new maps.LatLng(m.lat, m.lng),
            title: m.title,
          })
          marker.setMap(map)
          maps.event.addListener(marker, 'click', () => onSelect?.(m.id))
        }
      })
      .catch(() => {
        // SDK 로드 실패 → 지도 없이 리스트만 (부모 리스트가 항상 렌더됨)
      })

    return () => {
      cancelled = true
    }
  }, [markers, center, onSelect])

  return <div ref={ref} className="h-64 w-full rounded-2xl bg-surface-2" />
}
