export type AiProvider = 'gemini' | 'claude'

export interface AiKey {
  provider: AiProvider
  apiKey: string
}

export type AiErrorKind = 'invalid_key' | 'rate_limited' | 'billing' | 'network' | 'bad_response'

export class AiError extends Error {
  readonly kind: AiErrorKind

  constructor(kind: AiErrorKind, message?: string) {
    super(message ?? kind)
    this.name = 'AiError'
    this.kind = kind
  }
}

// bad_response는 기능별 문구를 쓰므로 여기에 없음
export const AI_ERROR_MESSAGE: Partial<Record<AiErrorKind, string>> = {
  invalid_key: '키가 올바르지 않아요. 설정에서 확인해주세요',
  rate_limited: 'AI 회사 사용 한도에 걸렸어요. 잠시 후 다시 시도해주세요',
  billing: 'AI 계정 잔액(크레딧)이 부족해요. 제공사 콘솔에서 확인해주세요',
  network: '인터넷 연결이 불안정해요. 연결을 확인하고 다시 시도해주세요',
}

export interface AiImage {
  base64: string
  mediaType: 'image/jpeg'
}

export interface GenerateRequest {
  system: string
  text: string
  image?: AiImage
  maxTokens?: number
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
