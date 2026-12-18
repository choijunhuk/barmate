// AI 공개 API — 사용자 키로 브라우저에서 제공사에 직접 요청한다.
import { data } from '../data'
import { UserFacingError } from '../errors'
import type { CanMakeContext } from '../canMake'
import type { Wine } from '../../types'
import { generate } from './providers'
import { extractJson } from './json'
import { loadAiKey } from './keyStore'
import { matchLabel, parseLabelItems, LABEL_SYSTEM, LABEL_USER_TEXT, LABEL_MAX_TOKENS } from './label'
import { matchShelf, shelfSystem, SHELF_USER_TEXT, SHELF_MAX_TOKENS, type ShelfAiResult } from './shelf'
import {
  MENU_SYSTEM,
  MENU_USER_TEXT,
  MENU_MAX_TOKENS,
  parseMenuItems,
  type MenuItem,
} from './menu'
import { AISLE_SYSTEM, AISLE_USER_TEXT, AISLE_MAX_TOKENS, parseAisleItems, type AisleItem } from './aisle'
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
export type { MenuItem } from './menu'
export type { AisleItem } from './aisle'

const FALLBACK = {
  test: '연결에 실패했어요. 잠시 후 다시 시도해주세요',
  label: '라벨을 읽지 못했어요. 라벨이 잘 보이게 다시 찍어주세요 📷',
  shelf: '선반을 읽지 못했어요. 병 라벨이 보이게 다시 찍어주세요 📷',
  menu: '메뉴판을 읽지 못했어요. 글씨가 잘 보이게 다시 찍어주세요 📷',
  aisle: '진열대를 읽지 못했어요. 라벨과 가격표가 보이게 다시 찍어주세요 📷',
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
    // 키가 유효한지만 본다 — 응답 형식은 검사하지 않는다 (텍스트가 없으면 generate가 bad_response)
    await generate(key, { system: '짧게 답한다.', text: 'ping', maxTokens: 20 })
  })
}

// 라벨 스캔 — 병이 여러 개 찍혀도 병마다 결과를 돌려준다(못 읽었으면 빈 배열).
export async function scanLabel(file: Blob): Promise<ScanResult[]> {
  const key = requireKey()
  return guarded(FALLBACK.label, async () => {
    const base64 = await toBase64(file)
    const text = await generate(key, {
      system: LABEL_SYSTEM,
      text: LABEL_USER_TEXT,
      image: { base64, mediaType: 'image/jpeg' },
      maxTokens: LABEL_MAX_TOKENS,
    })
    const items = parseLabelItems(extractJson(text))
    if (items.length === 0) return []
    const [wines, spirits] = await Promise.all([data.listWines(), data.listSpirits()])
    return items.map((item) => matchLabel(item, wines, spirits))
  })
}

// 홈바 선반 스캔 — 후보만 반환, 저장은 사용자 확인 후 클라이언트에서
export async function scanShelf(file: Blob): Promise<{ candidates: ShelfCandidate[] }> {
  const key = requireKey()
  return guarded(FALLBACK.shelf, async () => {
    const base64 = await toBase64(file)
    const [ingredients, spirits] = await Promise.all([data.listIngredients(), data.listSpirits()])
    const text = await generate(key, {
      system: shelfSystem(ingredients.filter((i) => !i.is_pantry_item).map((i) => i.id)),
      text: SHELF_USER_TEXT,
      image: { base64, mediaType: 'image/jpeg' },
      maxTokens: SHELF_MAX_TOKENS,
    })
    const result = extractJson<ShelfAiResult>(text)
    return { candidates: matchShelf(result, ingredients, spirits) }
  })
}

// 바 메뉴판 스캔 — 사진과 고정 지시문만 보낸다. 셀러·프로필 정보는 넣지 않는다.
export async function scanMenu(file: Blob): Promise<MenuItem[]> {
  const key = requireKey()
  return guarded(FALLBACK.menu, async () => {
    const base64 = await toBase64(file)
    const text = await generate(key, {
      system: MENU_SYSTEM,
      text: MENU_USER_TEXT,
      image: { base64, mediaType: 'image/jpeg' },
      maxTokens: MENU_MAX_TOKENS,
    })
    return parseMenuItems(extractJson(text))
  })
}

// 매대 스캔 — 진열대 사진과 고정 지시문만 보낸다. 매장 선택·셀러·프로필 정보는 넣지 않는다.
export async function scanAisle(file: Blob): Promise<AisleItem[]> {
  const key = requireKey()
  return guarded(FALLBACK.aisle, async () => {
    const base64 = await toBase64(file)
    const text = await generate(key, {
      system: AISLE_SYSTEM,
      text: AISLE_USER_TEXT,
      image: { base64, mediaType: 'image/jpeg' },
      maxTokens: AISLE_MAX_TOKENS,
    })
    return parseAisleItems(extractJson(text))
  })
}

export async function chatWine(
  message: string,
  ctx: ChatContext,
  options: ChatOptions = {},
): Promise<ChatResult> {
  const invalid = validateChatInput(message, options)
  if (invalid) throw new UserFacingError(invalid)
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
  // AiError·UserFacingError만 사용자 문구. 그 밖의 Error(브라우저 원문 등)는 화면에 내보내지 않는다.
  return { message: e instanceof UserFacingError ? e.message : fallback, showSettingsLink: false }
}
