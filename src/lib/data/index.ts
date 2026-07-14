import type { DataProvider } from './types'
import { localProvider } from './local'

export type { DataProvider } from './types'

// VITE_SUPABASE_URL 설정 시 supabase 모드, 아니면 로컬 모드(시드 JSON + localStorage).
// supabase 어댑터는 동적 import — 로컬 모드 번들에서 supabase-js 코드 경로 미실행.
let provider: DataProvider = localProvider

if (import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY) {
  const mod = await import('./supabase')
  provider = mod.supabaseProvider
}

export const data: DataProvider = provider
