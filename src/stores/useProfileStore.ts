import { create } from 'zustand'
import type { UserProfile } from '../types'
import { data } from '../lib/data'

interface ProfileState {
  profile: UserProfile | null
  loaded: boolean
  load: () => Promise<void>
  save: (profile: UserProfile) => Promise<void>
}

export const useProfileStore = create<ProfileState>((set, get) => ({
  profile: null,
  loaded: false,
  async load() {
    if (get().loaded) return
    const profile = await data.getProfile().catch(() => null)
    set({ profile, loaded: true })
  },
  async save(profile) {
    await data.saveProfile(profile)
    set({ profile, loaded: true })
  },
}))
