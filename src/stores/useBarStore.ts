import { create } from 'zustand'
import type {
  BarInventoryItem,
  Cocktail,
  CocktailIngredient,
  Ingredient,
  IngredientSubstitution,
  Spirit,
} from '../types'
import { data } from '../lib/data'
import type { CanMakeContext } from '../lib/canMake'
import { BAR_BASIC_IDS } from '../lib/bar'

interface BarState {
  spirits: Spirit[]
  cocktails: Cocktail[]
  recipes: CocktailIngredient[]
  ingredients: Ingredient[]
  substitutions: IngredientSubstitution[]
  inventory: BarInventoryItem[]
  loaded: boolean
  error: string | null
  load: () => Promise<void>
  retry: () => Promise<void>
  refreshInventory: () => Promise<void>
  // label: 병 브랜드(예: 미도리). 기본 재료(콜라·레몬즙 등)는 브랜드 없이 있다/없다만 저장
  addItem: (ingredientId: string, label?: string) => Promise<void>
  updateItem: (id: string, patch: Partial<BarInventoryItem>) => Promise<void>
  removeItem: (id: string) => Promise<void>
  canMakeContext: () => CanMakeContext
}

let pendingLoad: Promise<void> | undefined

export const useBarStore = create<BarState>((set, get) => ({
  spirits: [],
  cocktails: [],
  recipes: [],
  ingredients: [],
  substitutions: [],
  inventory: [],
  loaded: false,
  error: null,

  async load() {
    // error 상태에서 자동 재시도 금지 — [store] deps effect가 refire되며 무한 요청 루프가 되기 때문.
    // 재시도는 retry()(사용자 명시 액션)로만.
    if (get().loaded || get().error) return
    if (pendingLoad) return pendingLoad
    pendingLoad = Promise.all([
      data.listSpirits(),
      data.listCocktails(),
      data.listCocktailIngredients(),
      data.listIngredients(),
      data.listSubstitutions(),
      data.listBarInventory().catch(() => []),
    ]).then(([spirits, cocktails, recipes, ingredients, substitutions, inventory]) => {
      set({ spirits, cocktails, recipes, ingredients, substitutions, inventory, loaded: true, error: null })
    }).catch((e: unknown) => {
      set({ error: e instanceof Error ? e.message : '데이터를 불러오지 못했어요' })
    }).finally(() => { pendingLoad = undefined })
    return pendingLoad
  },

  async retry() {
    set({ error: null })
    return get().load()
  },

  async refreshInventory() {
    set({ inventory: await data.listBarInventory().catch(() => []) })
  },

  async addItem(ingredientId, label = '') {
    const brand = BAR_BASIC_IDS.has(ingredientId) ? '' : label.trim().slice(0, 80)
    if (get().inventory.some((i) => i.ingredient_id === ingredientId && (i.label ?? '') === brand)) return
    // 브랜드 없이 등록해 둔 같은 재료 병이 있으면 새 병을 만들지 않고 그 병에 브랜드를 붙인다
    const unnamed = brand && get().inventory.find((i) => i.ingredient_id === ingredientId && !i.label)
    if (unnamed) {
      await data.updateBarItem(unnamed.id, { label: brand })
      await get().refreshInventory()
      return
    }
    await data.addBarItem({
      ingredient_id: ingredientId,
      label: brand,
      opened_at: null,
      amount_left: 'full',
      purchased_price_krw: null,
      note: '',
    })
    await get().refreshInventory()
  },

  async updateItem(id, patch) {
    await data.updateBarItem(id, patch)
    await get().refreshInventory()
  },

  async removeItem(id) {
    await data.removeBarItem(id)
    await get().refreshInventory()
  },

  canMakeContext() {
    const s = get()
    return {
      cocktails: s.cocktails,
      recipes: s.recipes,
      ingredients: s.ingredients,
      substitutions: s.substitutions,
      ownedIngredientIds: new Set(s.inventory.map((i) => i.ingredient_id)),
      priceOf: (id) => s.ingredients.find((i) => i.id === id)?.avg_price_krw ?? null,
    }
  },
}))
