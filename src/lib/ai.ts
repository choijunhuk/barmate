import { data } from './data'

// AI 기능은 Supabase Edge Function 경유(키 은닉). 로컬 모드에선 미사용 안내.
export function aiAvailable(): boolean {
  return data.mode === 'supabase'
}

export interface ScanResult {
  found: boolean
  name_en: string | null
  name_ko: string | null
  grape: string | null
  country: string | null
  confidence: 'high' | 'medium' | 'low'
  matched_wine_id: string | null
}

export interface ChatResult {
  reply: string
  recommendations: { wine_id: string; reason: string }[]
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

export async function scanLabel(file: Blob): Promise<ScanResult> {
  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve((reader.result as string).split(',')[1])
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
  return invoke<ScanResult>('label-scan', { image_base64: base64, media_type: 'image/jpeg' })
}

export async function chatWine(
  message: string,
  options: { budget_max?: number; type?: string } = {},
): Promise<ChatResult> {
  return invoke<ChatResult>('wine-chat', { message, ...options })
}
