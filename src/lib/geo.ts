// 두 좌표 간 거리 (km) — 하버사인
export function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLng = ((lng2 - lng1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export function formatDistance(km: number): string {
  return km < 1 ? `${Math.round(km * 1000)}m` : `${km.toFixed(1)}km`
}

type Position = { lat: number; lng: number }

// 마지막으로 얻은 좌표. 모듈 메모리에만 두고 어떤 저장소에도 쓰지 않는다.
let lastPosition: Position | null = null

// 위치 권한 요청. 거부/실패 시 null (폴백: 지역 선택)
export function getCurrentPosition(): Promise<Position | null> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        lastPosition = { lat: pos.coords.latitude, lng: pos.coords.longitude }
        resolve(lastPosition)
      },
      () => resolve(null),
      { timeout: 5000 },
    )
  })
}

// 이미 허용된 경우에만 현재 위치를 조회한다. 권한 프롬프트를 새로 띄우지 않는다.
export async function getPositionIfGranted(): Promise<Position | null> {
  try {
    const status = await navigator.permissions?.query({ name: 'geolocation' })
    if (status?.state === 'granted') return (await getCurrentPosition()) ?? lastPosition
  } catch {
    // 조회 실패: 기억한 위치로 폴백
  }
  return lastPosition
}

// 서울 주요 지역 폴백 좌표 (위치 권한 거부 시 드롭다운)
export const SEOUL_REGIONS = [
  { name: '강남', lat: 37.4979, lng: 127.0276 },
  { name: '홍대/마포', lat: 37.5563, lng: 126.9236 },
  { name: '용산/이태원', lat: 37.5326, lng: 126.9905 },
  { name: '잠실/송파', lat: 37.5133, lng: 127.1001 },
  { name: '종로/광화문', lat: 37.5704, lng: 126.9821 },
  { name: '여의도/영등포', lat: 37.5219, lng: 126.9245 },
  { name: '성수/왕십리', lat: 37.5445, lng: 127.0561 },
  { name: '강서/마곡', lat: 37.5602, lng: 126.8253 },
] as const
