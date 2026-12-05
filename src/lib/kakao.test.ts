import { afterEach, describe, expect, it, vi } from 'vitest'

async function fresh() {
  vi.resetModules()
  return await import('./kakao')
}

function scripts() {
  return Array.from(document.head.querySelectorAll('script'))
}

function fakeMaps() {
  return { load: (cb: () => void) => cb() } as never
}

afterEach(() => {
  document.head.querySelectorAll('script').forEach((s) => s.remove())
  delete window.kakao
  vi.unstubAllEnvs()
})

describe('kakao loader', () => {
  it('getKakaoKey returns null when the env key is empty', async () => {
    vi.stubEnv('VITE_KAKAO_MAP_KEY', '')
    const { getKakaoKey } = await fresh()
    expect(getKakaoKey()).toBeNull()
  })

  it('kakaoSdkUrl encodes the key and asks for services', async () => {
    const { kakaoSdkUrl } = await fresh()
    expect(kakaoSdkUrl('a&b')).toBe(
      'https://dapi.kakao.com/v2/maps/sdk.js?appkey=a%26b&autoload=false&libraries=services',
    )
  })

  it('loadKakao rejects without a key and adds no script', async () => {
    vi.stubEnv('VITE_KAKAO_MAP_KEY', '')
    const { loadKakao } = await fresh()
    await expect(loadKakao()).rejects.toThrow()
    expect(scripts().length).toBe(0)
  })

  it('loadKakao adds one script and caches the result', async () => {
    vi.stubEnv('VITE_KAKAO_MAP_KEY', 'k')
    const { loadKakao, kakaoSdkUrl } = await fresh()
    const p1 = loadKakao()
    const p2 = loadKakao()
    expect(scripts().length).toBe(1)
    expect(scripts()[0].src).toBe(kakaoSdkUrl('k'))
    const maps = fakeMaps()
    window.kakao = { maps }
    scripts()[0].onload?.(new Event('load'))
    expect(await p1).toBe(maps)
    expect(await p2).toBe(maps)
  })

  it('loadKakao retries after a failed load', async () => {
    vi.stubEnv('VITE_KAKAO_MAP_KEY', 'k')
    const { loadKakao, kakaoSdkUrl } = await fresh()
    const first = loadKakao()
    scripts()[0].onerror?.(new Event('error'))
    await expect(first).rejects.toThrow()
    const second = loadKakao()
    expect(scripts().length).toBe(2)
    expect(scripts()[1].src).toBe(kakaoSdkUrl('k'))
    const maps = fakeMaps()
    window.kakao = { maps }
    scripts()[1].onload?.(new Event('load'))
    expect(await second).toBe(maps)
  })
})
