import type {
  Wine,
  PriceRecord,
  Store,
  StoreInventory,
  Pairing,
  UserProfile,
  CellarEntry,
  PriceAlert,
} from '../../types'
import type { DataProvider } from './types'
import winesJson from '../../data/seed/wines.json'
import priceRecordsJson from '../../data/seed/price_records.json'
import storesJson from '../../data/seed/stores.json'
import storeInventoryJson from '../../data/seed/store_inventory.json'
import pairingsJson from '../../data/seed/pairings.json'

const LOCAL_USER = 'local-user'
const KEYS = {
  profile: 'winemate.profile',
  cellar: 'winemate.cellar',
  alerts: 'winemate.alerts',
} as const

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function save(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value))
}

const wines = winesJson as Wine[]
const priceRecords = priceRecordsJson as PriceRecord[]
const stores = storesJson as Store[]
const storeInventory = storeInventoryJson as StoreInventory[]
const pairings = pairingsJson as Pairing[]

export const localProvider: DataProvider = {
  mode: 'local',

  async listWines() {
    return wines
  },
  async getWine(id) {
    return wines.find((w) => w.id === id) ?? null
  },
  async listPriceRecords(wineId) {
    return priceRecords.filter((p) => p.wine_id === wineId)
  },
  async listStores() {
    return stores
  },
  async listStoreInventory(wineId) {
    return storeInventory.filter((s) => s.wine_id === wineId)
  },
  async listPairings() {
    return pairings
  },

  async getProfile() {
    return load<UserProfile | null>(KEYS.profile, null)
  },
  async saveProfile(profile) {
    save(KEYS.profile, { ...profile, user_id: LOCAL_USER })
  },

  async listCellarEntries() {
    return load<CellarEntry[]>(KEYS.cellar, [])
  },
  async addCellarEntry(entry) {
    const entries = load<CellarEntry[]>(KEYS.cellar, [])
    const created: CellarEntry = {
      ...entry,
      id: crypto.randomUUID(),
      user_id: LOCAL_USER,
    }
    save(KEYS.cellar, [created, ...entries])
    return created
  },
  async updateCellarEntry(id, patch) {
    const entries = load<CellarEntry[]>(KEYS.cellar, [])
    save(
      KEYS.cellar,
      entries.map((e) => (e.id === id ? { ...e, ...patch, id: e.id, user_id: e.user_id } : e)),
    )
  },
  async deleteCellarEntry(id) {
    const entries = load<CellarEntry[]>(KEYS.cellar, [])
    save(
      KEYS.cellar,
      entries.filter((e) => e.id !== id),
    )
  },
  async uploadPhoto(file) {
    // 로컬 모드: 데이터 URL로 인라인 저장 (호출 측에서 압축·리사이즈 후 전달)
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result as string)
      reader.onerror = () => reject(reader.error)
      reader.readAsDataURL(file)
    })
  },

  async listAlerts() {
    return load<PriceAlert[]>(KEYS.alerts, [])
  },
  async addAlert(wineId, targetPrice) {
    const alerts = load<PriceAlert[]>(KEYS.alerts, [])
    const created: PriceAlert = {
      id: crypto.randomUUID(),
      user_id: LOCAL_USER,
      wine_id: wineId,
      target_price_krw: targetPrice,
      is_active: true,
      created_at: new Date().toISOString(),
    }
    save(KEYS.alerts, [created, ...alerts])
  },
  async removeAlert(id) {
    const alerts = load<PriceAlert[]>(KEYS.alerts, [])
    save(
      KEYS.alerts,
      alerts.filter((a) => a.id !== id),
    )
  },
}
