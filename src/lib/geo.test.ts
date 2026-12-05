import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const POS = { latitude: 37.5, longitude: 127.0 }

function stubNav(opts: { state?: PermissionState | 'throw' | 'none'; geo?: boolean }) {
  const getCurrent = vi.fn((ok: (p: { coords: typeof POS }) => void) => ok({ coords: POS }))
  const nav: Record<string, unknown> = {}
  if (opts.geo !== false) nav.geolocation = { getCurrentPosition: getCurrent }
  if (opts.state !== 'none') {
    nav.permissions = {
      query: vi.fn(async () => {
        if (opts.state === 'throw') throw new Error('unsupported')
        return { state: opts.state }
      }),
    }
  }
  vi.stubGlobal('navigator', nav)
  return getCurrent
}

beforeEach(() => {
  vi.resetModules()
  localStorage.clear()
  sessionStorage.clear()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('getPositionIfGranted', () => {
  it('returns the live position when permission is granted', async () => {
    const getCurrent = stubNav({ state: 'granted' })
    const { getPositionIfGranted } = await import('./geo')
    expect(await getPositionIfGranted()).toEqual({ lat: 37.5, lng: 127.0 })
    expect(getCurrent).toHaveBeenCalledTimes(1)
  })

  it('does not prompt when permission is not granted and returns the last known position', async () => {
    const getCurrent = stubNav({ state: 'prompt' })
    const { getCurrentPosition, getPositionIfGranted } = await import('./geo')
    await getCurrentPosition()
    expect(await getPositionIfGranted()).toEqual({ lat: 37.5, lng: 127.0 })
    expect(getCurrent).toHaveBeenCalledTimes(1)
  })

  it('does not prompt when the permission query throws', async () => {
    const getCurrent = stubNav({ state: 'throw' })
    const { getPositionIfGranted } = await import('./geo')
    expect(await getPositionIfGranted()).toBeNull()
    expect(getCurrent).not.toHaveBeenCalled()
  })

  it('returns null without the Permissions API and without a last position', async () => {
    const getCurrent = stubNav({ state: 'none' })
    const { getPositionIfGranted } = await import('./geo')
    expect(await getPositionIfGranted()).toBeNull()
    expect(getCurrent).not.toHaveBeenCalled()
  })

  it('falls back to the last known position when the granted lookup fails', async () => {
    stubNav({ state: 'prompt' })
    const geo = await import('./geo')
    await geo.getCurrentPosition()
    vi.stubGlobal('navigator', {
      permissions: { query: vi.fn(async () => ({ state: 'granted' })) },
      geolocation: { getCurrentPosition: (_ok: unknown, fail: () => void) => fail() },
    })
    expect(await geo.getPositionIfGranted()).toEqual({ lat: 37.5, lng: 127.0 })
  })

  it('never writes the position to web storage', async () => {
    stubNav({ state: 'granted' })
    const { getCurrentPosition, getPositionIfGranted } = await import('./geo')
    await getCurrentPosition()
    await getPositionIfGranted()
    expect(localStorage.length).toBe(0)
    expect(sessionStorage.length).toBe(0)
  })
})
