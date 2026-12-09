import { describe, it, expect, vi, afterEach } from 'vitest'
import { cellarStats, compressImage, PhotoError, entryDisplayName, learnTasteFromCellar, openDaysLeft } from './cellar'
import { MENU_IMAGE } from './ai/menu'
import type { CellarEntry, Cocktail, Spirit, UserProfile, Wine } from '../types'

const wine = (over: Partial<Wine> & { id: string }): Wine =>
  ({
    type: 'red',
    sweetness: 3,
    acidity: 3,
    body: 3,
    avg_price_krw: 20000,
    open_shelf_life_days: 3,
    ...over,
  }) as Wine

const entry = (over: Partial<CellarEntry> & { id: string }): CellarEntry => ({
  user_id: 'u',
  wine_id: null,
  custom_wine_name: null,
  rating: 4,
  one_liner: '',
  photo_url: null,
  drank_at: '2026-07-01',
  opened_at: null,
  tags: [],
  ...over,
})

const profile: UserProfile = {
  user_id: 'u',
  taste_sweetness: 1,
  taste_acidity: 3,
  taste_body: 3,
  taste_adventure: 3,
  budget_default: 30000,
  onboarding_completed: true,
}

describe('learnTasteFromCellar', () => {
  it('4점+ 와인 평균과 7:3 블렌딩', () => {
    const wines = [wine({ id: 'sweet', sweetness: 5 })]
    const entries = [entry({ id: 'e1', wine_id: 'sweet', rating: 5 })]
    const learned = learnTasteFromCellar(profile, entries, wines)
    // 1*0.7 + 5*0.3 = 2.2 → 2
    expect(learned.taste_sweetness).toBe(2)
  })

  it('3점 이하 기록은 무시', () => {
    const wines = [wine({ id: 'sweet', sweetness: 5 })]
    const entries = [entry({ id: 'e1', wine_id: 'sweet', rating: 3 })]
    expect(learnTasteFromCellar(profile, entries, wines)).toEqual(profile)
  })

  it('직접 입력(wine_id 없음)은 무시', () => {
    const entries = [entry({ id: 'e1', custom_wine_name: '수제 와인', rating: 5 })]
    expect(learnTasteFromCellar(profile, entries, [])).toEqual(profile)
  })
})

describe('openDaysLeft', () => {
  const w = wine({ id: 'w', open_shelf_life_days: 3 })
  it('오픈 당일 → 3일 남음', () => {
    expect(openDaysLeft(entry({ id: 'e', opened_at: '2026-07-15' }), w, new Date(2026, 6, 15))).toBe(3)
  })
  it('마감일 → 0', () => {
    expect(openDaysLeft(entry({ id: 'e', opened_at: '2026-07-12' }), w, new Date(2026, 6, 15))).toBe(0)
  })
  it('지남 → 음수', () => {
    expect(openDaysLeft(entry({ id: 'e', opened_at: '2026-07-10' }), w, new Date(2026, 6, 15))).toBe(-2)
  })
  it('오픈 안 함 → null', () => {
    expect(openDaysLeft(entry({ id: 'e' }), w, new Date())).toBeNull()
  })
  it('일 단위 기한이 있는 스피릿(막걸리)도 D-day', () => {
    expect(openDaysLeft(entry({ id: 'e', opened_at: '2026-07-15' }), { open_shelf_life_days: 3 }, new Date(2026, 6, 15))).toBe(3)
  })
  it('일 단위 기한이 없는 스피릿 → null (월 단위 타이머가 맡는다)', () => {
    expect(openDaysLeft(entry({ id: 'e', opened_at: '2026-07-15' }), {}, new Date(2026, 6, 15))).toBeNull()
  })
})

describe('cellarStats', () => {
  it('타입 분포/평균/월별 집계', () => {
    const wines = [wine({ id: 'r', type: 'red', avg_price_krw: 30000 })]
    const entries = [
      entry({ id: '1', wine_id: 'r', rating: 5, drank_at: '2026-06-10' }),
      entry({ id: '2', custom_wine_name: '직접', rating: 3, drank_at: '2026-07-01' }),
    ]
    const s = cellarStats(entries, wines)
    expect(s.total).toBe(2)
    expect(s.byType.red).toBe(1)
    expect(s.byType.custom).toBe(1)
    expect(s.avgRating).toBe(4)
    expect(s.avgPrice).toBe(30000)
    expect(s.byMonth).toEqual([
      { month: '2026-06', count: 1 },
      { month: '2026-07', count: 1 },
    ])
  })
})

describe('compressImage 5MB 게이트', () => {
  it('5MB 초과 파일 거부', async () => {
    const { compressImage, MAX_PHOTO_BYTES } = await import('./cellar')
    const big = new File([new ArrayBuffer(MAX_PHOTO_BYTES + 1)], 'big.jpg', { type: 'image/jpeg' })
    await expect(compressImage(big)).rejects.toThrow('5MB')
  })
})

describe('entryDisplayName', () => {
  const wines = new Map([['w1', wine({ id: 'w1', name_ko: '와인A' })]])
  const spirits = new Map([['s1', { id: 's1', name_ko: '스피릿A' } as Spirit]])
  const cocktails = new Map([['c1', { id: 'c1', name_ko: '칵테일A' } as Cocktail]])
  const name = (e: CellarEntry) => entryDisplayName(e, wines, spirits, cocktails)

  it('와인 id가 있으면 와인 name_ko', () => {
    expect(name(entry({ id: 'e', wine_id: 'w1' }))).toBe('와인A')
  })
  it('스피릿만 있으면 스피릿 name_ko', () => {
    expect(name(entry({ id: 'e', spirit_id: 's1' }))).toBe('스피릿A')
  })
  it('칵테일만 있으면 칵테일 name_ko', () => {
    expect(name(entry({ id: 'e', cocktail_id: 'c1' }))).toBe('칵테일A')
  })
  it('목록에 없는 id는 custom_wine_name', () => {
    expect(name(entry({ id: 'e', wine_id: 'zzz', custom_wine_name: '직접 입력' }))).toBe('직접 입력')
  })
  it('아무것도 없으면 null', () => {
    expect(name(entry({ id: 'e' }))).toBeNull()
  })
})

describe('compressImage 크기 제한', () => {
  it('기본은 5MB 문구', async () => {
    const f = new File(['x'], 'a.jpg')
    Object.defineProperty(f, 'size', { value: 5 * 1024 * 1024 + 1 })
    await expect(compressImage(f)).rejects.toThrow('사진은 5MB 이하만 올릴 수 있어요')
  })
  it('maxBytes를 주면 그 숫자로', async () => {
    const f = new File(['x'], 'a.jpg')
    Object.defineProperty(f, 'size', { value: 15 * 1024 * 1024 + 1 })
    await expect(compressImage(f, MENU_IMAGE)).rejects.toThrow('사진은 15MB 이하만 올릴 수 있어요')
  })
})

describe('compressImage 사진 오류는 PhotoError', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })
  const DECODE_MESSAGE = '이 사진은 열 수 없어요. JPG나 PNG 사진으로 다시 시도해주세요'

  it('크기 초과도 PhotoError', async () => {
    const f = new File(['x'], 'a.jpg')
    Object.defineProperty(f, 'size', { value: 5 * 1024 * 1024 + 1 })
    await expect(compressImage(f)).rejects.toBeInstanceOf(PhotoError)
  })
  it('디코드 실패(HEIC 등)는 한국어 안내', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn().mockRejectedValue(new DOMException('The source image could not be decoded.')))
    const err = await compressImage(new File(['x'], 'a.heic')).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(PhotoError)
    expect((err as Error).message).toBe(DECODE_MESSAGE)
  })
  it('toBlob이 null이면 같은 안내', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 10, height: 10 }))
    const ctx = { drawImage: vi.fn() }
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as unknown as CanvasRenderingContext2D)
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb) => cb(null))
    const err = await compressImage(new File(['x'], 'a.jpg')).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(PhotoError)
    expect((err as Error).message).toBe(DECODE_MESSAGE)
  })
})
