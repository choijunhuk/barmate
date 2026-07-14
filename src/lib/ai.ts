import { data } from './data'

// AI 기능은 Supabase Edge Function 경유(키 은닉). 로컬 모드에선 미사용 안내.
export function aiAvailable(): boolean {
  return data.mode === 'supabase'
}

export interface ScanResult {
  found: boolean
  kind: 'wine' | 'spirit' | null
  name_en: string | null
  name_ko: string | null
  grape: string | null
  category: string | null
  country: string | null
  confidence: 'high' | 'medium' | 'low'
  matched_wine_id: string | null
  matched_spirit_id: string | null
}

export interface ChatResult {
  reply: string
  recommendations: { wine_id?: string; cocktail_id?: string; reason: string }[]
}

export interface ShelfCandidate {
  detected_name: string
  confidence: 'high' | 'medium' | 'low'
  matched_ingredient_id: string | null
  matched_name: string | null
}

async function invoke<T>(name: string, body: unknown): Promise<T> {
  const { getSupabase } = await import('./data/supabase')
  const { data: result, error } = await getSupabase().functions.invoke(name, {
    body: JSON.stringify(body),
  })
  if (error) {
    // Edge Function이 4xx로 보낸 한국어 에러 메시지 우선 사용
    const ctx = (error as { context?: Response }).context
    if (ctx) {
      const parsed = (await ctx.json().catch(() => null)) as { error?: string } | null
      if (parsed?.error) throw new Error(parsed.error)
    }
    throw new Error('요청에 실패했어요. 잠시 후 다시 시도해주세요')
  }
  return result as T
}

async function toBase64(file: Blob): Promise<string> {
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve((reader.result as string).split(',')[1])
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

export async function scanLabel(file: Blob): Promise<ScanResult> {
  const base64 = await toBase64(file)
  return invoke<ScanResult>('label-scan', { image_base64: base64, media_type: 'image/jpeg' })
}

// 홈바 선반 스캔 — 후보만 반환, 저장은 사용자 확인 후 클라이언트에서
export async function scanShelf(file: Blob): Promise<{ candidates: ShelfCandidate[] }> {
  const base64 = await toBase64(file)
  return invoke<{ candidates: ShelfCandidate[] }>('shelf-scan', {
    image_base64: base64,
    media_type: 'image/jpeg',
  })
}

export async function chatWine(
  message: string,
  options: { budget_max?: number; type?: string } = {},
): Promise<ChatResult> {
  return invoke<ChatResult>('wine-chat', { message, ...options })
}
