import { AiError } from '../types'
import type { GenerateRequest } from '../types'
import { postJson } from './errors'

interface ClaudeBlock {
  type?: string
  text?: string
}
interface ClaudeResponse {
  content?: ClaudeBlock[]
}

export async function callClaude(apiKey: string, model: string, req: GenerateRequest): Promise<string> {
  const content: unknown[] = []
  if (req.image) {
    content.push({ type: 'image', source: { type: 'base64', media_type: req.image.mediaType, data: req.image.base64 } })
  }
  content.push({ type: 'text', text: req.text })

  const data = (await postJson(
    'https://api.anthropic.com/v1/messages',
    {
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
      'content-type': 'application/json',
    },
    { model, max_tokens: req.maxTokens ?? 1024, system: req.system, messages: [{ role: 'user', content }] },
  )) as ClaudeResponse | null

  const block = data?.content?.find((b) => b.type === 'text')
  if (!block?.text) throw new AiError('bad_response')
  return block.text
}
