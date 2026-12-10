import { UserFacingError } from './errors'
import type { CellarEntry, Cocktail, Spirit, UserProfile, Wine, WineType } from '../types'

// 와인 → 스피릿 → 칵테일 이름 순, 셋 다 없으면 직접 입력한 이름
export function entryDisplayName(
  entry: CellarEntry,
  wineById: Map<string, Wine>,
  spiritById: Map<string, Spirit>,
  cocktailById: Map<string, Cocktail>,
): string | null {
  const wine = entry.wine_id ? wineById.get(entry.wine_id) : undefined
  const spirit = entry.spirit_id ? spiritById.get(entry.spirit_id) : undefined
  const cocktail = entry.cocktail_id ? cocktailById.get(entry.cocktail_id) : undefined
  return wine?.name_ko ?? spirit?.name_ko ?? cocktail?.name_ko ?? entry.custom_wine_name
}

// 4점 이상 준 와인들의 속성 평균 → 온보딩 취향과 7:3 블렌딩
export function learnTasteFromCellar(
  profile: UserProfile,
  entries: CellarEntry[],
  wines: Wine[],
): UserProfile {
  const wineById = new Map(wines.map((w) => [w.id, w]))
  const liked = entries
    .filter((e) => e.rating >= 4 && e.wine_id)
    .map((e) => wineById.get(e.wine_id!))
    .filter((w): w is Wine & { sweetness: number; acidity: number; body: number } =>
      w != null && w.sweetness != null && w.acidity != null && w.body != null)

  if (liked.length === 0) return profile

  const avg = (key: 'sweetness' | 'acidity' | 'body') =>
    liked.reduce((sum, w) => sum + w[key], 0) / liked.length

  const blend = (base: number, learned: number) =>
    Math.min(5, Math.max(1, Math.round(base * 0.7 + learned * 0.3)))

  return {
    ...profile,
    taste_sweetness: blend(profile.taste_sweetness, avg('sweetness')),
    taste_acidity: blend(profile.taste_acidity, avg('acidity')),
    taste_body: blend(profile.taste_body, avg('body')),
  }
}

// 오픈 타이머: 남은 일수 (0 = 오늘까지, 음수 = 지남). opened_at 없으면 null
// 와인, 또는 막걸리처럼 일 단위 기한이 있는 스피릿
export function openDaysLeft(
  entry: CellarEntry,
  item: { open_shelf_life_days?: number | null } | null,
  today: Date,
): number | null {
  if (!entry.opened_at || item?.open_shelf_life_days == null) return null
  const opened = new Date(entry.opened_at + 'T00:00:00')
  const deadline = new Date(opened)
  deadline.setDate(deadline.getDate() + item.open_shelf_life_days)
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  return Math.round((deadline.getTime() - t.getTime()) / 86400000)
}

export interface CellarStats {
  total: number
  byType: Partial<Record<WineType | 'spirit' | 'cocktail' | 'custom', number>>
  avgRating: number | null
  avgPrice: number | null
  byMonth: { month: string; count: number }[]
}

export function cellarStats(
  entries: CellarEntry[],
  wines: Wine[],
  spirits: Spirit[] = [],
  cocktails: Cocktail[] = [],
): CellarStats {
  const wineById = new Map(wines.map((w) => [w.id, w]))
  const spiritById = new Map(spirits.map((s) => [s.id, s]))
  const cocktailIds = new Set(cocktails.map((c) => c.id))
  const byType: CellarStats['byType'] = {}
  let priceSum = 0
  let priceCount = 0
  const byMonth = new Map<string, number>()

  for (const e of entries) {
    const wine = e.wine_id ? wineById.get(e.wine_id) : undefined
    const spirit = e.spirit_id ? spiritById.get(e.spirit_id) : undefined
    const type = wine?.type ?? (spirit ? 'spirit' : e.cocktail_id && cocktailIds.has(e.cocktail_id) ? 'cocktail' : 'custom')
    byType[type] = (byType[type] ?? 0) + 1
    const price = wine?.avg_price_krw ?? spirit?.avg_price_krw
    if (price != null) {
      priceSum += price
      priceCount++
    }
    const month = e.drank_at.slice(0, 7)
    byMonth.set(month, (byMonth.get(month) ?? 0) + 1)
  }

  return {
    total: entries.length,
    byType,
    avgRating: entries.length
      ? entries.reduce((s, e) => s + e.rating, 0) / entries.length
      : null,
    avgPrice: priceCount ? Math.round(priceSum / priceCount) : null,
    byMonth: [...byMonth.entries()]
      .map(([month, count]) => ({ month, count }))
      .sort((a, b) => a.month.localeCompare(b.month)),
  }
}

// 사진 리사이즈 — 로컬(localStorage)·Supabase 양쪽 용량 절약. 최대 변 900px JPEG
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024

export interface CompressOptions {
  maxEdge?: number
  quality?: number
  maxBytes?: number
}

const PHOTO_OPEN_FAILED = '이 사진은 열 수 없어요. JPG나 PNG 사진으로 다시 시도해주세요'

// 사용자에게 그대로 보여줘도 되는 사진 오류
export class PhotoError extends UserFacingError {
  constructor(message: string) {
    super(message)
    this.name = 'PhotoError'
  }
}

export async function compressImage(file: File, options: CompressOptions = {}): Promise<Blob> {
  const { maxEdge = 900, quality = 0.82, maxBytes = MAX_PHOTO_BYTES } = options
  if (file.size > maxBytes) {
    throw new PhotoError(`사진은 ${Math.round(maxBytes / (1024 * 1024))}MB 이하만 올릴 수 있어요`)
  }
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new PhotoError(PHOTO_OPEN_FAILED)
  }
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return await new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new PhotoError(PHOTO_OPEN_FAILED))),
      'image/jpeg',
      quality,
    )
  })
}
