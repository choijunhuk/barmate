import type { AiKey } from './types'

export const AI_KEY_STORAGE = 'winemate.aiKey'

function read(store: () => Storage, key: string): string | null {
  try {
    return store().getItem(key)
  } catch {
    return null
  }
}

function remove(store: () => Storage, key: string): void {
  try {
    store().removeItem(key)
  } catch {
    // 저장소 접근 불가(사파리 프라이빗 모드 등) — 무시
  }
}

function parse(raw: string): AiKey | null {
  try {
    const v = JSON.parse(raw) as Partial<AiKey> | null
    if (
      v &&
      (v.provider === 'gemini' || v.provider === 'claude') &&
      typeof v.apiKey === 'string' &&
      v.apiKey.trim() !== ''
    ) {
      return { provider: v.provider, apiKey: v.apiKey }
    }
  } catch {
    // 깨진 JSON
  }
  return null
}

const local = () => localStorage
const session = () => sessionStorage

export function loadAiKey(): AiKey | null {
  for (const store of [local, session]) {
    const raw = read(store, AI_KEY_STORAGE)
    if (raw === null) continue
    const key = parse(raw)
    if (key) return key
    remove(store, AI_KEY_STORAGE)
  }
  return null
}

// 저장에 성공하면 true, 저장소가 막혀 있으면 false (호출자가 사용자에게 알린다)
export function saveAiKey(key: AiKey, remember: boolean): boolean {
  const apiKey = key.apiKey.trim()
  if (!apiKey) throw new Error('API 키가 비어 있어요')
  const value = JSON.stringify({ provider: key.provider, apiKey })
  try {
    ;(remember ? localStorage : sessionStorage).setItem(AI_KEY_STORAGE, value)
    remove(remember ? session : local, AI_KEY_STORAGE)
    return true
  } catch {
    return false
  }
}

export function clearAiKey(): void {
  remove(local, AI_KEY_STORAGE)
  remove(session, AI_KEY_STORAGE)
}

export function isKeyRemembered(): boolean {
  return read(local, AI_KEY_STORAGE) !== null
}

export function maskKey(apiKey: string): string {
  return apiKey.length > 4 ? `••••${apiKey.slice(-4)}` : '••••'
}
