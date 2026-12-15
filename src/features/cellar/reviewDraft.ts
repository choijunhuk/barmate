import type { BarPlace } from '../../types'
import { isBarPlace } from '../../lib/barPlace'

export interface ReviewDraft {
  selection: { kind: 'wine' | 'spirit' | 'cocktail'; id: string; name: string } | null
  customName: string
  rating: number
  oneLiner: string
  tags: string
  place: BarPlace | null
  photo?: { name: string; dataUrl: string }
  savedAt?: number
}

const PREFIX = 'winemate.reviewDraft.'
const LATEST = PREFIX + 'latest'
const MAX_AGE = 30 * 24 * 60 * 60 * 1000

export function draftKey(identity: string): string {
  return PREFIX + encodeURIComponent(identity)
}

export function latestDraftKey(): string | null {
  try {
    const pointed = localStorage.getItem(LATEST)
    if (pointed?.startsWith(PREFIX) && pointed !== LATEST && readDraft(pointed)) return pointed
    const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i))
      .filter((key): key is string => !!key && key.startsWith(PREFIX) && key !== LATEST)
    return keys.filter((key) => readDraft(key)).sort((a, b) =>
      (readDraft(b)?.savedAt ?? 0) - (readDraft(a)?.savedAt ?? 0))[0] ?? null
  } catch { return null }
}

export function readDraft(key: string): ReviewDraft | null {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return null
    const v = JSON.parse(raw) as ReviewDraft
    if (v && typeof v.savedAt === 'number' && Date.now() - v.savedAt > MAX_AGE) {
      if (key.startsWith(PREFIX)) localStorage.removeItem(key)
      return null
    }
    if (!v || typeof v.savedAt !== 'number' || v.savedAt > Date.now() ||
      (v.place !== null && !isBarPlace(v.place)) || typeof v.customName !== 'string' || !Number.isInteger(v.rating) || v.rating < 1 || v.rating > 5 ||
      typeof v.oneLiner !== 'string' || typeof v.tags !== 'string' ||
      (v.selection !== null && (!v.selection || !['wine', 'spirit', 'cocktail'].includes(v.selection.kind) ||
        typeof v.selection.id !== 'string' || typeof v.selection.name !== 'string'))) return null
    return v
  } catch { return null }
}

export function saveDraft(key: string, draft: ReviewDraft): boolean {
  try {
    localStorage.setItem(key, JSON.stringify({ ...draft, savedAt: Date.now() }))
    localStorage.setItem(LATEST, key)
    return true
  } catch { return false }
}

export function clearDraft(key: string): void {
  try {
    localStorage.removeItem(key)
    if (localStorage.getItem(LATEST) === key) {
      localStorage.removeItem(LATEST)
      const next = latestDraftKey()
      if (next) localStorage.setItem(LATEST, next)
    }
  } catch { /* Private browsing can block storage. */ }
}

export function draftPhoto(file: File): Promise<ReviewDraft['photo']> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(reader.error)
    reader.onload = () => resolve({ name: file.name, dataUrl: reader.result as string })
    reader.readAsDataURL(file)
  })
}

export function photoFile(photo: NonNullable<ReviewDraft['photo']>): File {
  const [header, body] = photo.dataUrl.split(',')
  const type = /^data:(image\/(?:jpeg|png|webp));base64$/.exec(header)?.[1]
  if (!type || !body || body.length > 1_500_000) throw new Error('Invalid draft photo')
  const bytes = Uint8Array.from(atob(body), (c) => c.charCodeAt(0))
  return new File([bytes], photo.name, { type })
}
