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

// 모든 데이터 접근의 계약. UI는 이 인터페이스만 사용한다 (local/supabase 모드 무관).
export interface DataProvider {
  readonly mode: 'local' | 'supabase'

  // 공개 카탈로그 (비로그인 열람 가능)
  listWines(): Promise<Wine[]>
  getWine(id: string): Promise<Wine | null>
  listPriceRecords(wineId: string): Promise<PriceRecord[]>
  listStores(): Promise<Store[]>
  listStoreInventory(wineId: string): Promise<StoreInventory[]>
  listPairings(): Promise<Pairing[]>

  // 유저 데이터
  getProfile(): Promise<UserProfile | null>
  saveProfile(profile: UserProfile): Promise<void>

  listCellarEntries(): Promise<CellarEntry[]>
  addCellarEntry(entry: Omit<CellarEntry, 'id' | 'user_id'>): Promise<CellarEntry>
  updateCellarEntry(id: string, patch: Partial<CellarEntry>): Promise<void>
  deleteCellarEntry(id: string): Promise<void>
  uploadPhoto(file: Blob): Promise<string> // 저장된 사진 URL 반환

  listAlerts(): Promise<PriceAlert[]>
  addAlert(wineId: string, targetPrice: number): Promise<void>
  removeAlert(id: string): Promise<void>
}
