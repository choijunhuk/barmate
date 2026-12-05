import { AiError } from '../types'
import type { AiErrorKind } from '../types'

export function classifyHttpError(status: number, bodyText: string): AiErrorKind {
  if (status === 401 || status === 403) return 'invalid_key'
  if (status === 402) return 'billing'
  if (status === 429 || status === 529) return 'rate_limited'
  if (status === 400) {
    if (bodyText.includes('API_KEY_INVALID') || bodyText.includes('API key not valid')) return 'invalid_key'
    if (bodyText.includes('credit balance')) return 'billing'
  }
  return 'bad_response'
}

/**
 * JSON POST + 에러 분류. 에러 메시지에는 kind만 담는다(키·URL·본문 금지).
 */
export async function postJson(
  url: string,
  headers: Record<string, string>,
  body: unknown,
): Promise<unknown> {
  let res: Response
  try {
    res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) })
  } catch {
    throw new AiError('network')
  }
  if (!res.ok) {
    let text = ''
    try {
      text = await res.text()
    } catch {
      // 본문을 못 읽어도 상태 코드로 분류
    }
    throw new AiError(classifyHttpError(res.status, text))
  }
  try {
    return await res.json()
  } catch {
    throw new AiError('bad_response')
  }
}
