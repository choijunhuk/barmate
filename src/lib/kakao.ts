// Kakao Maps SDK 공용 로더. VITE_KAKAO_MAP_KEY가 없으면 로드하지 않는다.
export interface KakaoPlaceDoc {
  id: string
  place_name: string
  category_name: string
  phone: string
  address_name: string
  road_address_name: string
  x: string // 경도
  y: string // 위도
  place_url: string
  distance: string // m 단위 문자열, location이 없으면 ''
}

export type KakaoStatus = 'OK' | 'ZERO_RESULT' | 'ERROR'

export interface KakaoSearchOptions {
  location?: unknown
  radius?: number
  sort?: string
}

export interface KakaoPlaces {
  keywordSearch(
    keyword: string,
    cb: (docs: KakaoPlaceDoc[], status: KakaoStatus) => void,
    opts?: KakaoSearchOptions,
  ): void
}

export interface KakaoMaps {
  load(cb: () => void): void
  Map: new (el: HTMLElement, opts: unknown) => unknown
  LatLng: new (lat: number, lng: number) => unknown
  Marker: new (opts: unknown) => { setMap(map: unknown): void }
  event: { addListener(target: unknown, type: string, cb: () => void): void }
  services: {
    Places: new () => KakaoPlaces
    Status: { OK: 'OK'; ZERO_RESULT: 'ZERO_RESULT'; ERROR: 'ERROR' }
    SortBy: { ACCURACY: string; DISTANCE: string }
  }
}

declare global {
  interface Window {
    kakao?: { maps: KakaoMaps }
  }
}

export function getKakaoKey(): string | null {
  const key = import.meta.env.VITE_KAKAO_MAP_KEY as string | undefined
  return key ? key : null
}

export function kakaoSdkUrl(appKey: string): string {
  return `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(appKey)}&autoload=false&libraries=services`
}

const LOAD_TIMEOUT_MS = 12_000

let sdkPromise: Promise<KakaoMaps> | null = null

export function loadKakao(): Promise<KakaoMaps> {
  if (sdkPromise) return sdkPromise
  const key = getKakaoKey()
  if (!key) return Promise.reject(new Error('Kakao Maps 키가 설정되지 않았어요'))

  const promise = new Promise<KakaoMaps>((resolve, reject) => {
    const script = document.createElement('script')
    const fail = (message: string) => {
      clearTimeout(timer)
      script.remove() // 죽은 태그가 재시도마다 쌓이지 않게 한다
      reject(new Error(message))
    }
    // services 후속 스크립트가 실패하면 maps.load 콜백이 영영 오지 않는다
    const timer = setTimeout(() => fail('Kakao Maps SDK 로드 시간 초과'), LOAD_TIMEOUT_MS)
    script.src = kakaoSdkUrl(key)
    script.onload = () => {
      const maps = window.kakao?.maps
      if (!maps) {
        fail('Kakao Maps SDK 초기화 실패')
        return
      }
      maps.load(() => {
        clearTimeout(timer)
        resolve(maps)
      })
    }
    script.onerror = () => fail('Kakao Maps SDK 로드 실패')
    document.head.appendChild(script)
  })
  sdkPromise = promise
  // 실패한 promise를 캐시에 남기면 영영 재시도할 수 없다
  promise.catch(() => {
    if (sdkPromise === promise) sdkPromise = null
  })
  return promise
}
