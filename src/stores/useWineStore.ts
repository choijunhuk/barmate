import { create } from 'zustand'
import type { Pairing, Wine } from '../types'
import { data } from '../lib/data'

interface WineState {
  wines: Wine[]
  pairings: Pairing[]
  loaded: boolean
  error: string | null
  load: () => Promise<void>
}

export const useWineStore = create<WineState>((set, get) => ({
  wines: [],
  pairings: [],
  loaded: false,
  error: null,
  async load() {
    if (get().loaded) return
    try {
      const [wines, pairings] = await Promise.all([data.listWines(), data.listPairings()])
      set({ wines, pairings, loaded: true, error: null })
    } catch (e) {
      set({ error: e instanceof Error ? e.message : '데이터를 불러오지 못했어요' })
    }
  },
}))
