import { describe, it, expect } from 'vitest'
import { extractJson } from './json'
import { AiError } from './types'

describe('extractJson', () => {
  it('코드펜스·설명문 섞인 응답에서 JSON 추출', () => {
    expect(extractJson('네! ```json\n{"a":1}\n``` 끝')).toEqual({ a: 1 })
  })

  it('JSON이 없으면 AiError bad_response', () => {
    try {
      extractJson('죄송해요')
      expect.unreachable()
    } catch (e) {
      expect(e).toBeInstanceOf(AiError)
      expect((e as AiError).kind).toBe('bad_response')
    }
  })

  it('깨진 JSON도 bad_response', () => {
    expect(() => extractJson('{oops}')).toThrow(AiError)
  })
})
