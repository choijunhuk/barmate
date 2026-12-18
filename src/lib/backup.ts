import { loadPersonalPhotos } from '../stores/usePersonalPhotos'
import { isBarPlace } from './barPlace'
import { isSeenPrice, SEEN_KEY, SEEN_LIMIT } from './aisle/seenPrices'
import { CHANNEL_LABEL } from './price'
import type { BarInventoryItem, CellarEntry, PriceAlert, RestockAlert, UserProfile } from '../types'
import type { SeenPrice } from './aisle/seenPrices'

// Only these device records may travel between installations. In particular, never enumerate storage.
const keys = {
  cellar: 'winemate.cellar', bar: 'winemate.bar', profile: 'winemate.profile',
  ratings: 'barmate.ratings.v1', prices: SEEN_KEY, alerts: 'winemate.alerts', restock: 'winemate.restock',
}
type Records = {
  cellar: CellarEntry[]
  bar: BarInventoryItem[]
  profile: UserProfile | null
  ratings: Record<string, number>
  prices: SeenPrice[]
  alerts: PriceAlert[]
  restock: RestockAlert[]
}
export type Backup = Records & {
  format: 'barmate-v1'
  photos: Record<string, string>
}

const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const id = (v: unknown) => typeof v === 'string' && /^[a-z0-9_-]+$/i.test(v)
const ref = (v: string) => /^(wine|spirit|cocktail):[a-z0-9_-]+$/i.test(v)
const rating = (v: unknown) => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 5
const date = (v: unknown) => typeof v === 'string' && /^\d{4}-\d\d-\d\d/.test(v) && Number.isFinite(Date.parse(v))
const jpeg = (v: unknown) => typeof v === 'string' && v.startsWith('data:image/jpeg;base64,/9j/') && /^[A-Za-z0-9+/]+={0,2}$/.test(v.slice(23))

function validRecords(r: Record<string, unknown>) {
  const p = r.profile
  return (p === null || (record(p) && [p.taste_acidity, p.taste_body, p.taste_sweetness, p.taste_adventure].every(rating)
    && typeof p.onboarding_completed === 'boolean' && Number.isFinite(p.budget_default))) &&
    record(r.ratings) && Object.entries(r.ratings).every(([k, v]) => ref(k) && rating(v)) &&
    Array.isArray(r.cellar) && r.cellar.every((e) => record(e) && id(e.id) && rating(e.rating) && date(e.drank_at)
      && (e.opened_at == null || date(e.opened_at)) && typeof e.one_liner === 'string'
      && [e.wine_id, e.spirit_id, e.cocktail_id].every((v) => v == null || id(v))
      && (e.custom_wine_name == null || typeof e.custom_wine_name === 'string')
      && Array.isArray(e.tags) && e.tags.every((t) => typeof t === 'string')
      && (e.place == null || isBarPlace(e.place)) && (e.photo_url == null || jpeg(e.photo_url))) &&
    Array.isArray(r.bar) && r.bar.every((b) => record(b) && id(b.id) && id(b.ingredient_id)
      && (b.opened_at == null || date(b.opened_at)) && typeof b.note === 'string'
      && (b.label == null || (typeof b.label === 'string' && b.label.length <= 80))
      && (b.remaining_ml == null || (typeof b.remaining_ml === 'number' && Number.isFinite(b.remaining_ml) && b.remaining_ml >= 1 && b.remaining_ml <= 10000))
      && typeof b.amount_left === 'string' && ['full', 'half', 'low'].includes(b.amount_left)) &&
    Array.isArray(r.prices) && r.prices.every(isSeenPrice) &&
    Array.isArray(r.alerts) && r.alerts.every((v) => record(v) && id(v.id) && id(v.wine_id)
      && Number.isFinite(v.target_price_krw) && typeof v.is_active === 'boolean' && date(v.created_at)) &&
    Array.isArray(r.restock) && r.restock.every((v) => record(v) && id(v.id) && id(v.spirit_id)
      && typeof v.is_active === 'boolean' && date(v.created_at)
      && (v.channel === null || (typeof v.channel === 'string' && Object.hasOwn(CHANNEL_LABEL, v.channel))))
}

export function parseBackup(text: string): Backup {
  const data: unknown = JSON.parse(text)
  if (!record(data) || data.format !== 'barmate-v1' || !validRecords(data) ||
      !record(data.photos) || !Object.entries(data.photos).every(([k, v]) => ref(k) && jpeg(v))) {
    throw new Error('Invalid backup')
  }
  return data as Backup
}

const fields = Object.keys(keys) as (keyof Records)[]

function readRecords(): Records {
  const result = Object.fromEntries(fields.map((field) => {
    const fallback = field === 'profile' ? 'null' : field === 'ratings' ? '{}' : '[]'
    return [field, JSON.parse(localStorage.getItem(keys[field]) ?? fallback)]
  }))
  if (!validRecords(result)) throw new Error('Invalid local records')
  return result as Records
}

function dataUrl(bytes: ArrayBuffer) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(new Blob([bytes], { type: 'image/jpeg' }))
  })
}

export async function createBackup(): Promise<Backup> {
  const records = readRecords()
  const db = await loadPersonalPhotos()
  const store = db.transaction('photos').objectStore('photos')
  const entries = await new Promise<[string, ArrayBuffer][]>((resolve, reject) => {
    const rows: [string, ArrayBuffer][] = []
    const cursor = store.openCursor()
    cursor.onerror = () => reject(cursor.error)
    cursor.onsuccess = () => {
      const row = cursor.result
      if (!row) return resolve(rows)
      rows.push([String(row.key), row.value])
      row.continue()
    }
  })
  const photos: Record<string, string> = {}
  for (const [key, bytes] of entries) photos[key] = await dataUrl(bytes)
  return { format: 'barmate-v1', ...records, photos }
}

function merge<T extends { id: string }>(local: T[], imported: T[], key: (item: T) => string = (item) => item.id) {
  const seen = new Set(local.map(key))
  const ids = new Set(local.map((item) => item.id))
  const result = [...local]
  for (const item of imported) {
    if (seen.has(key(item)) || ids.has(item.id)) continue
    seen.add(key(item))
    ids.add(item.id)
    result.push(item)
  }
  return result
}

// 같은 재료라도 브랜드가 다르면 다른 병. 이름 없는 병은 같은 재료 병이 이미 있으면 같은 병으로 본다.
function mergeBar(local: BarInventoryItem[], imported: BarInventoryItem[]) {
  const result = [...local]
  for (const item of imported) {
    const label = item.label ?? ''
    if (result.some((b) => b.id === item.id
      || (b.ingredient_id === item.ingredient_id && (!label || (b.label ?? '') === label)))) continue
    result.push(item)
  }
  return result
}

export function mergeRecords(local: Records, backup: Backup): Records {
  return {
    profile: local.profile ?? backup.profile,
    ratings: { ...backup.ratings, ...local.ratings },
    cellar: merge(local.cellar, backup.cellar).sort((a, b) => b.drank_at.localeCompare(a.drank_at)),
    bar: mergeBar(local.bar, backup.bar),
    alerts: merge(local.alerts, backup.alerts, (a) => a.wine_id),
    restock: merge(local.restock, backup.restock, (a) => a.spirit_id + ':' + a.channel),
    prices: merge(local.prices.map(withPriceKey), backup.prices.map(withPriceKey))
      .slice(0, SEEN_LIMIT).map((row) => row.price),
  }
}

function withPriceKey(price: SeenPrice) {
  return { id: [price.kind, price.id, price.channel].join(':'), price }
}

export async function restoreBackup(backup: Backup) {
  const db = await loadPersonalPhotos()
  const photos = new Map<string, ArrayBuffer>()
  for (const [key, url] of Object.entries(backup.photos)) {
    const bytes = Uint8Array.from(atob(url.slice(23)), (ch) => ch.charCodeAt(0))
    const image = await createImageBitmap(new Blob([bytes], { type: 'image/jpeg' }))
    image.close()
    photos.set(key, bytes.buffer)
  }
  // Stage photo inserts first. Abort the whole transaction on quota or localStorage failure.
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('photos', 'readwrite')
    const store = tx.objectStore('photos')
    const before = new Map<string, string | null>()
    tx.oncomplete = () => resolve()
    tx.onabort = () => {
      try {
        for (const [key, value] of [...before].reverse()) {
          if (value === null) localStorage.removeItem(key)
          else localStorage.setItem(key, value)
        }
      } finally { reject(tx.error ?? new Error('Restore failed')) }
    }
    const existing = store.getAllKeys()
    existing.onsuccess = () => {
      try {
        const merged = mergeRecords(readRecords(), backup)
        const saved = new Set(existing.result)
        for (const [key, bytes] of photos) if (!saved.has(key)) store.add(bytes, key)
        for (const field of fields) {
          const key = keys[field]
          const previous = localStorage.getItem(key)
          const value = JSON.stringify(merged[field])
          if (value === previous) continue
          localStorage.setItem(key, value)
          before.set(key, previous)
        }
      } catch {
        tx.abort()
      }
    }
  })
}
