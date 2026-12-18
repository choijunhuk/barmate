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
  | 'traders' // 이마트 트레이더스 (0013 마이그레이션)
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
  sweetness: number | null // 1-5, 출처에 없으면 null
  acidity: number | null // 1-5
  body: number | null // 1-5
  tannin: number | null // 1-5
  abv: number
  avg_price_krw: number | null
  price_tier: PriceTier | null
  description_ko: string
  beginner_friendly: boolean
  image_url: string | null
  serving_temp_min: number | null
  serving_temp_max: number | null
  open_shelf_life_days: number | null
  glass_type: GlassType | null
  price_note: string
}

export interface PriceRecord {
  id: string
  wine_id: string | null
  spirit_id?: string | null // BarMate 확장 — 기존 시드엔 필드 없음(optional)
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
  wine_id: string | null
  spirit_id?: string | null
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
  spirit_id?: string | null // BarMate: specific 스피릿 매칭
  cocktail_id?: string | null // BarMate: specific 칵테일 매칭
  spirit_category?: SpiritCategory | null // BarMate: category 스피릿 매칭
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

export type BarKind = 'wine' | 'cocktail' | 'whisky'

// 마신 바의 Kakao 장소 스냅샷. 좌표는 사용자 위치가 아니라 바의 위치다.
export interface BarPlace {
  kakao_id: string
  name: string
  address: string
  lat: number
  lng: number
  kind: BarKind
  place_url: string
}

export interface CellarEntry {
  id: string
  user_id: string
  wine_id: string | null
  spirit_id?: string | null // BarMate: 마신 스피릿 기록
  cocktail_id?: string | null // BarMate: 마신 칵테일 기록
  custom_wine_name: string | null
  rating: number // 1-5
  one_liner: string
  photo_url: string | null
  drank_at: string // ISO date
  opened_at: string | null // 오픈 타이머용
  tags: string[]
  place?: BarPlace | null // 마신 바 스냅샷
}

export interface PriceAlert {
  id: string
  user_id: string
  wine_id: string
  target_price_krw: number
  is_active: boolean
  created_at: string
}

// ===== BarMate 확장 =====

export type SpiritCategory =
  | 'whisky'
  | 'gin'
  | 'rum'
  | 'vodka'
  | 'tequila'
  | 'liqueur'
  | 'brandy'
  | 'soju_premium' // 라벨은 '소주' — 희석식·증류식 모두(subcategory로 구분)
  | 'traditional' // 전통주: 막걸리·약주·청주·과실주·전통 리큐르
  | 'other'
export type IngredientType =
  | 'spirit'
  | 'liqueur'
  | 'mixer'
  | 'juice'
  | 'syrup'
  | 'garnish'
  | 'bitters'
  | 'other'
export type SubstitutionQuality = 'perfect' | 'good' | 'emergency'
export type CocktailTechnique = 'build' | 'shake' | 'stir' | 'blend' | 'muddle' | 'layer'
export type RecipeUnit = 'ml' | 'dash' | 'piece' | 'tsp' | 'filled' | 'barspoon' | 'g' | 'sprig' | 'leaf' | 'slice' | 'drop'
export type InventoryAmount = 'full' | 'half' | 'low'
export type ServeStyle = 'neat' | 'rocks' | 'highball' | 'cocktail'

export interface Spirit {
  id: string
  name_ko: string
  name_en: string
  category: SpiritCategory
  subcategory: string
  country: string
  region: string
  abv: number
  avg_price_krw: number | null
  price_tier: PriceTier | null
  flavor_notes: string[]
  peat_level: number | null // 0-5
  sweetness: number | null // 1-5
  beginner_friendly: boolean
  image_url: string | null
  description_ko: string
  recommended_serve: ServeStyle[]
  open_shelf_life_months: number | null // 와인(days)과 달리 월 단위
  open_shelf_life_days?: number // 막걸리·약주처럼 몇 주 안에 상하는 술은 일 단위(있으면 월 대신 이것)
  price_note: string
  volume_ml?: number // 시세가 가리키는 병 용량. 없으면 표준 700ml (소주 360ml, 막걸리 750ml 등)
  source_url?: string | null
}

export interface Ingredient {
  id: string
  name_ko: string
  name_en: string
  type: IngredientType
  spirit_id: string | null // 술인 경우 spirits FK
  avg_price_krw: number | null
  shelf_life_after_open_days: number | null
  is_pantry_item: boolean // 설탕/소금처럼 기본 보유 가정
}

export interface Cocktail {
  id: string
  name_ko: string
  name_en: string
  base_spirit_category: SpiritCategory
  difficulty: number // 1-3
  technique: CocktailTechnique
  glass_type: string
  abv_estimate: number
  sweetness: number | null // 1-5
  description_ko: string
  story_ko: string // 한 줄 유래
  image_url: string | null
  is_classic: boolean
  source_url?: string | null
  steps_ko?: string[]
}

export interface CocktailIngredient {
  cocktail_id: string
  ingredient_id: string
  amount: number
  unit: RecipeUnit
  is_optional: boolean
  sort_order: number
}

export interface IngredientSubstitution {
  original_id: string
  substitute_id: string
  quality: SubstitutionQuality
  ratio_note: string
  note_ko: string
}

export interface BarInventoryItem {
  id: string
  user_id: string
  ingredient_id: string
  opened_at: string | null
  amount_left: InventoryAmount
  remaining_ml?: number | null
  purchased_price_krw: number | null
  note: string
  // 병에 적힌 브랜드·제품명(예: 미도리, 조니워커 블루). 빈 값이면 재료만 등록한 병
  label?: string
}

export interface RestockAlert {
  id: string
  user_id: string
  spirit_id: string
  channel: Channel | null
  is_active: boolean
  created_at: string
}

// 음료 참조 유니온 — 모든 공통 지점(검색/다이어리/가격)은 이것만 사용
export type BeverageRef =
  | { kind: 'wine'; id: string }
  | { kind: 'spirit'; id: string }
  | { kind: 'cocktail'; id: string }

// 오픈 라이선스 이미지 (P2 tier-1) — 출처 표기 필수
export interface BeverageImage {
  id: string
  wine_id: string | null
  spirit_id: string | null
  cocktail_id: string | null
  source: 'wikimedia' | 'openfoodfacts' | 'user_upload' | 'illustration'
  url: string
  thumb_url: string | null
  license: string
  license_url: string | null
  author: string | null
  source_page_url: string | null
}
