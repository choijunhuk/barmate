import type { AiKey, AiProvider, GenerateRequest } from '../types'
import { callClaude } from './claude'
import { callGemini } from './gemini'

export { classifyHttpError } from './errors'
export { callClaude } from './claude'
export { callGemini } from './gemini'

export const AI_MODELS: Record<AiProvider, string> = {
  gemini: 'gemini-3.8-flash',
  claude: 'claude-haiku-5-5',
}

export const PROVIDER_LABEL: Record<AiProvider, string> = {
  gemini: 'Gemini (Google)',
  claude: 'Claude (Anthropic)',
}

export const KEY_GUIDE_URL: Record<AiProvider, string> = {
  gemini: 'https://aistudio.google.com/apikey',
  claude: 'https://platform.claude.com/keys/api-keys',
}

export function generate(key: AiKey, req: GenerateRequest): Promise<string> {
  const model = AI_MODELS[key.provider]
  return key.provider === 'gemini'
    ? callGemini(key.apiKey, model, req)
    : callClaude(key.apiKey, model, req)
}
