import { create } from 'zustand'
import type { Pairing, Wine } from '../types'
import { data } from '../lib/data'

interface WineState {
  wines: Wine[]
  pairings: Pairing[]
  loaded: boolean
  error: string | null
  load: () => Promise<void>
  retry: () => Promise<void>
}

let pendingLoad: Promise<void> | undefined

export const useWineStore = create<WineState>((set, get) => ({
  wines: [],
  pairings: [],
  loaded: false,
  error: null,
  async load() {
    // error 상태에서 자동 재시도 금지 — [store] deps effect가 refire되며 무한 요청 루프가 되기 때문.
    // 재시도는 retry()(사용자 명시 액션)로만.
    if (get().loaded || get().error) return
    if (pendingLoad) return pendingLoad
    pendingLoad = Promise.all([data.listWines(), data.listPairings()]).then(([wines, pairings]) => {
      set({ wines, pairings, loaded: true, error: null })
    }).catch((e: unknown) => {
      set({ error: e instanceof Error ? e.message : '데이터를 불러오지 못했어요' })
    }).finally(() => { pendingLoad = undefined })
    return pendingLoad
  },
  async retry() {
    set({ error: null })
    return get().load()
  },
}))
