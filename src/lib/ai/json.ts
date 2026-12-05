import { AiError } from './types'

// 모델 응답에서 첫 `{` ~ 마지막 `}` 구간을 JSON으로 파싱 (코드펜스·설명문 허용)
export function extractJson<T>(text: string): T {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start === -1 || end <= start) throw new AiError('bad_response')
  try {
    return JSON.parse(text.slice(start, end + 1)) as T
  } catch {
    throw new AiError('bad_response')
  }
}
