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
  refreshInventory: () => Promise<void>
  addItem: (ingredientId: string) => Promise<void>
  updateItem: (id: string, patch: Partial<BarInventoryItem>) => Promise<void>
  removeItem: (id: string) => Promise<void>
  canMakeContext: () => CanMakeContext
}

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
    if (get().loaded) return
    try {
      const [spirits, cocktails, recipes, ingredients, substitutions, inventory] =
        await Promise.all([
          data.listSpirits(),
          data.listCocktails(),
          data.listCocktailIngredients(),
          data.listIngredients(),
          data.listSubstitutions(),
          data.listBarInventory().catch(() => []),
        ])
      set({ spirits, cocktails, recipes, ingredients, substitutions, inventory, loaded: true })
    } catch (e) {
      set({ error: e instanceof Error ? e.message : '데이터를 불러오지 못했어요' })
    }
  },

  async refreshInventory() {
    set({ inventory: await data.listBarInventory().catch(() => []) })
  },

  async addItem(ingredientId) {
    await data.addBarItem({
      ingredient_id: ingredientId,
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
