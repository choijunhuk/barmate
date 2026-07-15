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
  Channel,
  BeverageImage,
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

  // ===== BarMate 확장 =====

  // 공개 카탈로그
  listSpirits(): Promise<Spirit[]>
  getSpirit(id: string): Promise<Spirit | null>
  listCocktails(): Promise<Cocktail[]>
  getCocktail(id: string): Promise<Cocktail | null>
  listCocktailIngredients(): Promise<CocktailIngredient[]>
  listIngredients(): Promise<Ingredient[]>
  listSubstitutions(): Promise<IngredientSubstitution[]>
  listSpiritPriceRecords(spiritId: string): Promise<PriceRecord[]>
  listSpiritStoreInventory(spiritId: string): Promise<StoreInventory[]>

  // 홈바 인벤토리
  listBarInventory(): Promise<BarInventoryItem[]>
  addBarItem(item: Omit<BarInventoryItem, 'id' | 'user_id'>): Promise<BarInventoryItem>
  updateBarItem(id: string, patch: Partial<BarInventoryItem>): Promise<void>
  removeBarItem(id: string): Promise<void>

  // 입고 알림
  listRestockAlerts(): Promise<RestockAlert[]>
  addRestockAlert(spiritId: string, channel?: Channel): Promise<void>
  removeRestockAlert(id: string): Promise<void>

  // 오픈 라이선스 이미지 (없으면 절차적 아트로 폴백)
  listBeverageImages(): Promise<BeverageImage[]>

  // 자동 게시 특가 (급락 감지)
  listActiveDeals(): Promise<ActiveDeal[]>
}

export interface ActiveDeal {
  wine_id: string
  current_lowest: number
  week_avg: number
  drop_pct: number
}
