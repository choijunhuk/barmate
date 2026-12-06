import { AiError } from '../types'
import type { GenerateRequest } from '../types'
import { postJson } from './errors'

// Gemini는 thinking 토큰도 maxOutputTokens에 포함 → 낮은 상한이면 보이는 답이 비므로 여유분을 더한다
export const GEMINI_THINKING_HEADROOM = 2048

interface GeminiPart {
  text?: string
  thought?: boolean
}
interface GeminiResponse {
  candidates?: { content?: { parts?: GeminiPart[] } }[]
}

export async function callGemini(apiKey: string, model: string, req: GenerateRequest): Promise<string> {
  const parts: unknown[] = []
  if (req.image) parts.push({ inlineData: { mimeType: req.image.mediaType, data: req.image.base64 } })
  parts.push({ text: req.text })

  const data = (await postJson(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    { 'x-goog-api-key': apiKey, 'content-type': 'application/json' },
    {
      systemInstruction: { parts: [{ text: req.system }] },
      contents: [{ role: 'user', parts }],
      generationConfig: {
        responseMimeType: 'application/json',
        maxOutputTokens: (req.maxTokens ?? 1024) + GEMINI_THINKING_HEADROOM,
        thinkingConfig: { thinkingLevel: 'low' },
      },
    },
  )) as GeminiResponse | null

  const text = (data?.candidates?.[0]?.content?.parts ?? [])
    .filter((p) => !p.thought && typeof p.text === 'string')
    .map((p) => p.text)
    .join('')
  if (!text) throw new AiError('bad_response')
  return text
}
