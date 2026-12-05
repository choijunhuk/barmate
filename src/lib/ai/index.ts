// AI 공개 API — 사용자 키로 브라우저에서 제공사에 직접 요청한다.
import { data } from '../data'
import type { CanMakeContext } from '../canMake'
import type { Wine } from '../../types'
import { generate } from './providers'
import { extractJson } from './json'
import { loadAiKey } from './keyStore'
import { matchLabel, LABEL_SYSTEM, LABEL_USER_TEXT, type LabelAiResult } from './label'
import { matchShelf, SHELF_SYSTEM, SHELF_USER_TEXT, SHELF_MAX_TOKENS, type ShelfAiResult } from './shelf'
import {
  buildChatSystem,
  filterRecommendations,
  ownedIngredientNames,
  pickMakeableCocktails,
  pickWineCandidates,
  validateChatInput,
  CHAT_MAX_TOKENS,
  EMPTY_CANDIDATES_REPLY,
  type ChatOptions,
} from './chat'
import {
  AiError,
  AI_ERROR_MESSAGE,
  type AiKey,
  type ChatResult,
  type ScanResult,
  type ShelfCandidate,
} from './types'

export { AiError } from './types'
export type { AiKey, AiProvider, ChatResult, ScanResult, ShelfCandidate } from './types'
export type { ChatOptions } from './chat'

const FALLBACK = {
  test: '연결에 실패했어요. 잠시 후 다시 시도해주세요',
  label: '라벨을 읽지 못했어요. 라벨이 잘 보이게 다시 찍어주세요 📷',
  shelf: '선반을 읽지 못했어요. 병 라벨이 보이게 다시 찍어주세요 📷',
  chat: '답변 생성에 실패했어요. 다시 물어봐 주세요 🙏',
}

export interface ChatContext {
  wines: Wine[]
  canMake: CanMakeContext
}

export function aiAvailable(): boolean {
  return loadAiKey() !== null
}

function requireKey(): AiKey {
  const key = loadAiKey()
  if (!key) throw new AiError('invalid_key', '먼저 설정에서 AI 키를 등록해주세요')
  return key
}

// 어떤 실패도 AiError(사용자 문구)로만 밖에 나가게 한다 — 원시 JS 에러 메시지가 화면에 닿지 않도록.
async function guarded<T>(fallback: string, run: () => Promise<T>): Promise<T> {
  try {
    return await run()
  } catch (e) {
    if (e instanceof AiError) throw new AiError(e.kind, AI_ERROR_MESSAGE[e.kind] ?? fallback)
    throw new AiError('bad_response', fallback)
  }
}

async function toBase64(file: Blob): Promise<string> {
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve((reader.result as string).split(',')[1])
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

export async function testAiKey(key: AiKey): Promise<void> {
  await guarded(FALLBACK.test, async () => {
    const text = await generate(key, {
      system: 'JSON만 출력한다. 형식: {"ok": true}',
      text: 'ping',
      maxTokens: 20,
    })
    extractJson(text)
  })
}

export async function scanLabel(file: Blob): Promise<ScanResult> {
  const key = requireKey()
  return guarded(FALLBACK.label, async () => {
    const base64 = await toBase64(file)
    const text = await generate(key, {
      system: LABEL_SYSTEM,
      text: LABEL_USER_TEXT,
      image: { base64, mediaType: 'image/jpeg' },
    })
    const result = extractJson<LabelAiResult>(text)
    const [wines, spirits] = await Promise.all([data.listWines(), data.listSpirits()])
    return matchLabel(result, wines, spirits)
  })
}

// 홈바 선반 스캔 — 후보만 반환, 저장은 사용자 확인 후 클라이언트에서
export async function scanShelf(file: Blob): Promise<{ candidates: ShelfCandidate[] }> {
  const key = requireKey()
  return guarded(FALLBACK.shelf, async () => {
    const base64 = await toBase64(file)
    const text = await generate(key, {
      system: SHELF_SYSTEM,
      text: SHELF_USER_TEXT,
      image: { base64, mediaType: 'image/jpeg' },
      maxTokens: SHELF_MAX_TOKENS,
    })
    const result = extractJson<ShelfAiResult>(text)
    const ingredients = await data.listIngredients()
    return { candidates: matchShelf(result, ingredients) }
  })
}

export async function chatWine(
  message: string,
  ctx: ChatContext,
  options: ChatOptions = {},
): Promise<ChatResult> {
  const invalid = validateChatInput(message, options)
  if (invalid) throw new Error(invalid)
  const key = requireKey()
  const wines = pickWineCandidates(ctx.wines, options)
  if (wines.length === 0) return { reply: EMPTY_CANDIDATES_REPLY, recommendations: [] }
  return guarded(FALLBACK.chat, async () => {
    const cocktails = pickMakeableCocktails(ctx.canMake)
    const text = await generate(key, {
      system: buildChatSystem(wines, cocktails, ownedIngredientNames(ctx.canMake)),
      text: message.trim(),
      maxTokens: CHAT_MAX_TOKENS,
    })
    return filterRecommendations(
      extractJson(text),
      new Set(wines.map((w) => w.id)),
      new Set(cocktails.map((c) => c.id)),
    )
  })
}

export function aiErrorView(
  e: unknown,
  fallback: string,
): { message: string; showSettingsLink: boolean } {
  if (e instanceof AiError) {
    return { message: e.message, showSettingsLink: e.kind === 'invalid_key' }
  }
  return { message: e instanceof Error ? e.message : fallback, showSettingsLink: false }
}
