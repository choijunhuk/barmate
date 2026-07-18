import { create } from 'zustand'
import type { UserProfile } from '../types'
import { data } from '../lib/data'

interface ProfileState {
  profile: UserProfile | null
  loaded: boolean
  error: string | null // 실오류 — "프로필 없음(신규 유저)"과 구분
  load: () => Promise<void>
  save: (profile: UserProfile) => Promise<void>
}

export const useProfileStore = create<ProfileState>((set, get) => ({
  profile: null,
  loaded: false,
  error: null,
  async load() {
    if (get().loaded) return
    try {
      const profile = await data.getProfile()
      set({ profile, loaded: true, error: null })
    } catch (e) {
      // 로드 실패를 신규 유저로 오인하지 않도록 error 보존. 앱 진행은 막지 않는다(loaded=true).
      set({
        profile: null,
        loaded: true,
        error: e instanceof Error ? e.message : '프로필을 불러오지 못했어요',
      })
    }
  },
  async save(profile) {
    await data.saveProfile(profile)
    set({ profile, loaded: true, error: null })
  },
}))
