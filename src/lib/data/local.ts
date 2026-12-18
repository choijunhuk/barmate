import type {
  Wine,
  PriceRecord,
  Store,
  StoreInventory,
  Pairing,
  UserProfile,
  CellarEntry,
  PriceAlert,
  Spirit,
  Cocktail,
  CocktailIngredient,
  Ingredient,
  IngredientSubstitution,
  BarInventoryItem,
  RestockAlert,
} from '../../types'
import type { DataProvider } from './types'
import priceRecordsJson from '../../data/seed/price_records.json'
import storesJson from '../../data/seed/stores.json'
import storeInventoryJson from '../../data/seed/store_inventory.json'
import pairingsJson from '../../data/seed/pairings.json'
import spiritPricesJson from '../../data/seed/spirit_prices.json'
import spiritStoreInventoryJson from '../../data/seed/spirit_store_inventory.json'
import substitutionsJson from '../../data/seed/substitutions.json'
import spiritPairingsJson from '../../data/seed/spirit_pairings.json'

const LOCAL_USER = 'local-user'
const KEYS = {
  profile: 'winemate.profile',
  cellar: 'winemate.cellar',
  alerts: 'winemate.alerts',
  bar: 'winemate.bar',
  restock: 'winemate.restock',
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

function loadCellar(): CellarEntry[] {
  const raw = localStorage.getItem(KEYS.cellar)
  if (raw === null) return []
  try {
    const entries: unknown = JSON.parse(raw)
    if (Array.isArray(entries)) return entries as CellarEntry[]
  } catch {
    // Preserve the original value so a later save cannot erase existing entries.
  }
  throw new Error('저장된 다이어리 데이터를 읽을 수 없어요. 이 브라우저의 사이트 데이터를 지우지 말고 백업 후 복구해 주세요.')
}

const priceRecords = priceRecordsJson as PriceRecord[]
const stores = storesJson as Store[]
const storeInventory = storeInventoryJson as StoreInventory[]
// 와인 페어링 + 스피릿/칵테일 안주 페어링 병합 (파일 분리 — 기존 시드 무수정)
const pairings = [...(pairingsJson as Pairing[]), ...(spiritPairingsJson as Pairing[])]
const spiritPrices = spiritPricesJson as PriceRecord[]
const spiritStoreInventory = spiritStoreInventoryJson as StoreInventory[]
const substitutions = substitutionsJson as IngredientSubstitution[]

export const localProvider: DataProvider = {
  mode: 'local',

  async listWines() {
    return (await import('../../data/seed/wines.json')).default as Wine[]
  },
  async getWine(id) {
    return (await localProvider.listWines()).find((w) => w.id === id) ?? null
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
    return loadCellar()
  },
  async addCellarEntry(entry) {
    const entries = loadCellar()
    const created: CellarEntry = {
      ...entry,
      id: crypto.randomUUID(),
      user_id: LOCAL_USER,
    }
    save(KEYS.cellar, [created, ...entries])
    return created
  },
  async updateCellarEntry(id, patch) {
    const entries = loadCellar()
    save(
      KEYS.cellar,
      entries.map((e) => (e.id === id ? { ...e, ...patch, id: e.id, user_id: e.user_id } : e)),
    )
  },
  async deleteCellarEntry(id) {
    const entries = loadCellar()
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

  // ===== BarMate 확장 =====
  async listSpirits() {
    return (await import('../../data/seed/spirits.json')).default as Spirit[]
  },
  async getSpirit(id) {
    return (await localProvider.listSpirits()).find((s) => s.id === id) ?? null
  },
  async listCocktails() {
    return (await import('../../data/seed/cocktails.json')).default as Cocktail[]
  },
  async getCocktail(id) {
    return (await localProvider.listCocktails()).find((c) => c.id === id) ?? null
  },
  async listCocktailIngredients() {
    return (await import('../../data/seed/cocktail_ingredients.json')).default as CocktailIngredient[]
  },
  async listIngredients() {
    return (await import('../../data/seed/ingredients.json')).default as Ingredient[]
  },
  async listSubstitutions() {
    return substitutions
  },
  async listSpiritPriceRecords(spiritId) {
    return spiritPrices.filter((p) => p.spirit_id === spiritId)
  },
  async listSpiritStoreInventory(spiritId) {
    return spiritStoreInventory.filter((s) => s.spirit_id === spiritId)
  },

  async listBarInventory() {
    return load<BarInventoryItem[]>(KEYS.bar, [])
  },
  async addBarItem(item) {
    const items = load<BarInventoryItem[]>(KEYS.bar, [])
    // 같은 재료·같은 브랜드 중복 등록 방지 (unique(user_id, ingredient_id, label) 미러)
    const existing = items.find((i) => i.ingredient_id === item.ingredient_id && (i.label ?? '') === (item.label ?? ''))
    if (existing) return existing
    const created: BarInventoryItem = { ...item, id: crypto.randomUUID(), user_id: LOCAL_USER }
    save(KEYS.bar, [created, ...items])
    return created
  },
  async updateBarItem(id, patch) {
    const items = load<BarInventoryItem[]>(KEYS.bar, [])
    save(
      KEYS.bar,
      items.map((i) => (i.id === id ? { ...i, ...patch, id: i.id, user_id: i.user_id } : i)),
    )
  },
  async removeBarItem(id) {
    const items = load<BarInventoryItem[]>(KEYS.bar, [])
    save(
      KEYS.bar,
      items.filter((i) => i.id !== id),
    )
  },

  async listRestockAlerts() {
    return load<RestockAlert[]>(KEYS.restock, [])
  },

  async listBeverageImages() {
    return [] as import("../../types").BeverageImage[] // 로컬 모드: 절차적 아트만 사용
  },
  async listActiveDeals() {
    // 로컬: 시드 시세에서 직접 급락 감지 (Supabase는 active_deals 테이블)
    const { findDeals } = await import('../deal')
    const byWine = new Map<string, PriceRecord[]>()
    for (const p of priceRecords) {
      if (!p.wine_id) continue
      const arr = byWine.get(p.wine_id) ?? []
      arr.push(p)
      byWine.set(p.wine_id, arr)
    }
    return findDeals(byWine, new Date()).map(({ wineId, deal }) => ({
      wine_id: wineId,
      current_lowest: deal.currentLowest,
      week_avg: deal.weekAvg,
      drop_pct: deal.dropPct,
    }))
  },
  async addRestockAlert(spiritId, channel) {
    const alerts = load<RestockAlert[]>(KEYS.restock, [])
    const created: RestockAlert = {
      id: crypto.randomUUID(),
      user_id: LOCAL_USER,
      spirit_id: spiritId,
      channel: channel ?? null,
      is_active: true,
      created_at: new Date().toISOString(),
    }
    save(KEYS.restock, [created, ...alerts])
  },
  async removeRestockAlert(id) {
    const alerts = load<RestockAlert[]>(KEYS.restock, [])
    save(
      KEYS.restock,
      alerts.filter((a) => a.id !== id),
    )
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
