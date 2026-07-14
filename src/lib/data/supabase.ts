import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type {
  Wine,
  PriceRecord,
  Store,
  StoreInventory,
  Pairing,
  UserProfile,
  CellarEntry,
  PriceAlert,
} from '../../types'
import type { DataProvider } from './types'

let client: SupabaseClient | null = null

export function getSupabase(): SupabaseClient {
  if (!client) {
    client = createClient(
      import.meta.env.VITE_SUPABASE_URL as string,
      import.meta.env.VITE_SUPABASE_ANON_KEY as string,
    )
  }
  return client
}

async function requireUserId(): Promise<string> {
  const { data, error } = await getSupabase().auth.getUser()
  if (error || !data.user) throw new Error('로그인이 필요합니다')
  return data.user.id
}

function throwIf(error: { message: string } | null): void {
  if (error) throw new Error(error.message)
}

export const supabaseProvider: DataProvider = {
  mode: 'supabase',

  async listWines() {
    const { data, error } = await getSupabase().from('wines').select('*')
    throwIf(error)
    return (data ?? []) as Wine[]
  },
  async getWine(id) {
    const { data, error } = await getSupabase().from('wines').select('*').eq('id', id).maybeSingle()
    throwIf(error)
    return (data as Wine) ?? null
  },
  async listPriceRecords(wineId) {
    const { data, error } = await getSupabase()
      .from('price_records')
      .select('*')
      .eq('wine_id', wineId)
      .order('recorded_at', { ascending: false })
    throwIf(error)
    return (data ?? []) as PriceRecord[]
  },
  async listStores() {
    const { data, error } = await getSupabase().from('stores').select('*')
    throwIf(error)
    return (data ?? []) as Store[]
  },
  async listStoreInventory(wineId) {
    const { data, error } = await getSupabase()
      .from('store_inventory')
      .select('*')
      .eq('wine_id', wineId)
    throwIf(error)
    return (data ?? []) as StoreInventory[]
  },
  async listPairings() {
    const { data, error } = await getSupabase().from('pairings').select('*')
    throwIf(error)
    return (data ?? []) as Pairing[]
  },

  async getProfile() {
    const userId = await requireUserId()
    const { data, error } = await getSupabase()
      .from('user_profiles')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle()
    throwIf(error)
    return (data as UserProfile) ?? null
  },
  async saveProfile(profile) {
    const userId = await requireUserId()
    const { error } = await getSupabase()
      .from('user_profiles')
      .upsert({ ...profile, user_id: userId })
    throwIf(error)
  },

  async listCellarEntries() {
    const { data, error } = await getSupabase()
      .from('cellar_entries')
      .select('*')
      .order('drank_at', { ascending: false })
    throwIf(error)
    return (data ?? []) as CellarEntry[]
  },
  async addCellarEntry(entry) {
    const userId = await requireUserId()
    const { data, error } = await getSupabase()
      .from('cellar_entries')
      .insert({ ...entry, user_id: userId })
      .select()
      .single()
    throwIf(error)
    return data as CellarEntry
  },
  async updateCellarEntry(id, patch) {
    const { error } = await getSupabase().from('cellar_entries').update(patch).eq('id', id)
    throwIf(error)
  },
  async deleteCellarEntry(id) {
    const { error } = await getSupabase().from('cellar_entries').delete().eq('id', id)
    throwIf(error)
  },
  async uploadPhoto(file) {
    const userId = await requireUserId()
    const path = `${userId}/${crypto.randomUUID()}.jpg`
    const { error } = await getSupabase().storage.from('cellar-photos').upload(path, file, {
      contentType: 'image/jpeg',
    })
    throwIf(error)
    const { data } = getSupabase().storage.from('cellar-photos').getPublicUrl(path)
    return data.publicUrl
  },

  async listAlerts() {
    const { data, error } = await getSupabase()
      .from('price_alerts')
      .select('*')
      .eq('is_active', true)
    throwIf(error)
    return (data ?? []) as PriceAlert[]
  },
  async addAlert(wineId, targetPrice) {
    const userId = await requireUserId()
    const { error } = await getSupabase().from('price_alerts').insert({
      user_id: userId,
      wine_id: wineId,
      target_price_krw: targetPrice,
    })
    throwIf(error)
  },
  async removeAlert(id) {
    const { error } = await getSupabase()
      .from('price_alerts')
      .update({ is_active: false })
      .eq('id', id)
    throwIf(error)
  },
}
