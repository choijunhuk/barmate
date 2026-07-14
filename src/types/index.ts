// 중앙 타입 정의 — supabase/migrations/0001_init.sql 스키마와 1:1 미러.
// Supabase 연결 시 `npm run gen:types`로 database.types.ts를 재생성해 대조한다.

export type WineType = 'red' | 'white' | 'sparkling' | 'dessert' | 'rose'
export type PriceTier = 'budget' | 'mid' | 'premium' | 'luxury'
export type GlassType = 'bordeaux' | 'burgundy' | 'flute' | 'white' | 'dessert'
export type Channel =
  | 'emart'
  | 'costco'
  | 'dailyshot'
  | 'winenara'
  | 'cu'
  | 'gs25'
  | 'lotte'
  | 'other'
export type FoodCategory =
  | '한식'
  | '치킨'
  | '피자'
  | '중식'
  | '일식'
  | '양식'
  | '디저트'
  | '안주'
export type MatchLevel = 'category' | 'specific'

export interface Wine {
  id: string
  name_ko: string
  name_en: string
  type: WineType
  grape_varieties: string[]
  country: string
  region: string
  vintage_note: string
  sweetness: number // 1-5
  acidity: number // 1-5
  body: number // 1-5
  tannin: number // 1-5
  abv: number
  avg_price_krw: number
  price_tier: PriceTier
  description_ko: string
  beginner_friendly: boolean
  image_url: string | null
  serving_temp_min: number
  serving_temp_max: number
  open_shelf_life_days: number
  glass_type: GlassType
  price_note: string
}

export interface PriceRecord {
  id: string
  wine_id: string
  channel: Channel
  price_krw: number
  recorded_at: string // ISO date
  is_sale: boolean
  note: string
}

export interface Store {
  id: string
  name: string
  channel: Channel
  address: string
  lat: number
  lng: number
  phone: string
  smart_order_available: boolean
  opening_hours: Record<string, string>
}

export interface StoreInventory {
  store_id: string
  wine_id: string
  in_stock: boolean
  last_checked: string
}

export interface Pairing {
  id: string
  food_name_ko: string
  food_category: FoodCategory
  match_level: MatchLevel
  wine_type: WineType | null // category 매칭일 때
  wine_id: string | null // specific 매칭일 때
  match_score: number // 1-5
  reason_ko: string
}

export interface UserProfile {
  user_id: string
  taste_sweetness: number // 1-5
  taste_acidity: number // 1-5
  taste_body: number // 1-5
  taste_adventure: number // 1-5
  budget_default: number // KRW
  onboarding_completed: boolean
}

export interface CellarEntry {
  id: string
  user_id: string
  wine_id: string | null
  custom_wine_name: string | null
  rating: number // 1-5
  one_liner: string
  photo_url: string | null
  drank_at: string // ISO date
  opened_at: string | null // 오픈 타이머용
  tags: string[]
}

export interface PriceAlert {
  id: string
  user_id: string
  wine_id: string
  target_price_krw: number
  is_active: boolean
  created_at: string
}
