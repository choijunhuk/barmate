import { create } from 'zustand'

export type RatedKind = 'wine' | 'spirit' | 'cocktail'
export type Ratings = Record<string, number>

const STORAGE_KEY = 'barmate.ratings.v1'

function readRatings(): Ratings {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return {}
    return Object.fromEntries(
      Object.entries(saved).filter(([key, value]) =>
        /^(wine|spirit|cocktail):[^:]+$/.test(key) &&
        Number.isInteger(value) &&
        Number(value) >= 1 &&
        Number(value) <= 5,
      ),
    )
  } catch {
    return {}
  }
}

interface RatingState {
  ratings: Ratings
  error: string | null
  rate: (kind: RatedKind, id: string, score: number | null) => void
}

export const useRatingStore = create<RatingState>((set, get) => ({
  ratings: readRatings(),
  error: null,
  rate(kind, id, score) {
    if (!id || (score !== null && (!Number.isInteger(score) || score < 1 || score > 5))) return
    const next = { ...get().ratings }
    if (score === null) delete next[`${kind}:${id}`]
    else next[`${kind}:${id}`] = score
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      set({ ratings: next, error: null })
    } catch {
      set({ error: '별점을 저장하지 못했어요. 저장 공간을 확인해 주세요.' })
    }
  },
}))
