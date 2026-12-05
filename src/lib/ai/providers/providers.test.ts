import { afterEach, describe, expect, it, vi } from 'vitest'
import { classifyHttpError, generate } from './index'
import { GEMINI_THINKING_HEADROOM } from './gemini'
import { CLAUDE_THINKING_HEADROOM } from './claude'

const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 })
afterEach(() => vi.unstubAllGlobals())

describe('providers', () => {
  it('gemini: 키는 헤더로만, 이미지·JSON 모드 포함', async () => {
    const fetchMock = vi.fn().mockResolvedValue(ok({ candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }] }))
    vi.stubGlobal('fetch', fetchMock)
    const text = await generate({ provider: 'gemini', apiKey: 'AIza-secret' },
      { system: 'S', text: 'T', image: { base64: 'AAA', mediaType: 'image/jpeg' } })
    expect(text).toBe('{"ok":true}')
    const [url, init] = fetchMock.mock.calls[0]
    expect(String(url)).toMatch(/^https:\/\/generativelanguage\.googleapis\.com\/v1beta\/models\/.+:generateContent$/)
    expect(String(url)).not.toContain('AIza-secret')
    expect(init.headers['x-goog-api-key']).toBe('AIza-secret')
    const body = JSON.parse(init.body)
    expect(body.systemInstruction.parts[0].text).toBe('S')
    expect(body.contents[0].parts).toContainEqual({ inlineData: { mimeType: 'image/jpeg', data: 'AAA' } })
    expect(body.generationConfig.responseMimeType).toBe('application/json')
  })

  it('gemini: thinking low + maxOutputTokens에 헤드룸 가산', async () => {
    const fetchMock = vi.fn().mockResolvedValue(ok({ candidates: [{ content: { parts: [{ text: 'x' }] } }] }))
    vi.stubGlobal('fetch', fetchMock)
    await generate({ provider: 'gemini', apiKey: 'k' }, { system: 'S', text: 'T', maxTokens: 800 })
    const body = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(GEMINI_THINKING_HEADROOM).toBe(2048)
    expect(body.generationConfig.maxOutputTokens).toBe(2848)
    expect(body.generationConfig.thinkingConfig).toEqual({ thinkingLevel: 'low' })
  })

  it('gemini: thought 파트는 응답 텍스트에서 제외', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok({
      candidates: [{ content: { parts: [{ text: 'thinking...', thought: true }, { text: '{"a":' }, { text: '1}' }] } }],
    })))
    const text = await generate({ provider: 'gemini', apiKey: 'k' }, { system: 'S', text: 'T' })
    expect(text).toBe('{"a":1}')
  })

  it('gemini: 텍스트 없으면 bad_response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok({ candidates: [{ content: { parts: [{ text: 'only', thought: true }] } }] })))
    await expect(generate({ provider: 'gemini', apiKey: 'k' }, { system: 'S', text: 'T' }))
      .rejects.toMatchObject({ kind: 'bad_response' })
  })

  it('claude: 브라우저 직접 호출 헤더와 이미지 블록', async () => {
    const fetchMock = vi.fn().mockResolvedValue(ok({ content: [{ type: 'text', text: '{"ok":true}' }] }))
    vi.stubGlobal('fetch', fetchMock)
    await generate({ provider: 'claude', apiKey: 'sk-ant-secret' },
      { system: 'S', text: 'T', image: { base64: 'AAA', mediaType: 'image/jpeg' } })
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://api.anthropic.com/v1/messages')
    expect(init.headers['x-api-key']).toBe('sk-ant-secret')
    expect(init.headers['anthropic-version']).toBe('2023-06-01')
    expect(init.headers['anthropic-dangerous-direct-browser-access']).toBe('true')
    const body = JSON.parse(init.body)
    expect(body.system).toBe('S')
    expect(body.max_tokens).toBe(1024 + CLAUDE_THINKING_HEADROOM)
    expect(body.messages[0].content[0]).toEqual({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: 'AAA' } })
  })

  it('claude: effort low + max_tokens에 헤드룸 가산, thinking 필드 없음', async () => {
    const fetchMock = vi.fn().mockImplementation(async () => ok({ content: [{ type: 'text', text: 'x' }] }))
    vi.stubGlobal('fetch', fetchMock)
    await generate({ provider: 'claude', apiKey: 'k' }, { system: 'S', text: 'T' })
    await generate({ provider: 'claude', apiKey: 'k' }, { system: 'S', text: 'T', maxTokens: 20 })
    expect(CLAUDE_THINKING_HEADROOM).toBe(2048)
    const first = JSON.parse(fetchMock.mock.calls[0][1].body)
    const second = JSON.parse(fetchMock.mock.calls[1][1].body)
    expect(first.output_config).toEqual({ effort: 'low' })
    expect(first.max_tokens).toBe(1024 + 2048)
    expect(second.output_config).toEqual({ effort: 'low' })
    expect(second.max_tokens).toBe(20 + 2048)
    expect('thinking' in first).toBe(false)
    expect('thinking' in second).toBe(false)
  })

  it('claude: 첫 text 블록을 사용, 없으면 bad_response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok({ content: [{ type: 'thinking' }, { type: 'text', text: 'hi' }] })))
    expect(await generate({ provider: 'claude', apiKey: 'k' }, { system: 'S', text: 'T' })).toBe('hi')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok({ content: [] })))
    await expect(generate({ provider: 'claude', apiKey: 'k' }, { system: 'S', text: 'T' }))
      .rejects.toMatchObject({ kind: 'bad_response' })
  })

  it.each([
    [400, '{"error":{"status":"INVALID_ARGUMENT","details":[{"reason":"API_KEY_INVALID"}]}}', 'invalid_key'],
    [403, '{"error":{"status":"PERMISSION_DENIED"}}', 'invalid_key'],
    [429, '{"error":{"status":"RESOURCE_EXHAUSTED"}}', 'rate_limited'],
    [401, '{"type":"error","error":{"type":"authentication_error"}}', 'invalid_key'],
    [400, '{"type":"error","error":{"type":"invalid_request_error","message":"Your credit balance is too low to access the Anthropic API."}}', 'billing'],
    [402, '{}', 'billing'],
    [529, '{"type":"error","error":{"type":"overloaded_error"}}', 'rate_limited'],
    [500, 'boom', 'bad_response'],
  ])('classifyHttpError(%i) → %s', (status, body, kind) => {
    expect(classifyHttpError(status, body)).toBe(kind)
  })

  it('HTTP 에러는 분류된 AiError로 throw', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{"error":{"details":[{"reason":"API_KEY_INVALID"}]}}', { status: 400 })))
    await expect(generate({ provider: 'gemini', apiKey: 'bad' }, { system: 'S', text: 'T' }))
      .rejects.toMatchObject({ kind: 'invalid_key' })
  })

  it('네트워크 실패는 network', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    await expect(generate({ provider: 'claude', apiKey: 'k' }, { system: 'S', text: 'T' }))
      .rejects.toMatchObject({ kind: 'network' })
  })
})
