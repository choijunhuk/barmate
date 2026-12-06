import type { AisleItem } from '../../lib/ai/aisle'
import type { Channel } from '../../types'

// 매대 스캔 결과를 화면을 닫았다 다시 열 때까지만 기억한다(상세 보기 → 뒤로 가기).
// 모듈 메모리에만 두므로 새로고침하면 사라진다(localStorage·서버·URL에 넣지 않는다).

export const AISLE_SESSION_TTL_MS = 3 * 60 * 60 * 1000

export interface AisleSession {
  items: AisleItem[]
  shots: number
  here: Channel | null
  savedAt: number
}

let current: AisleSession | null = null

export function saveAisleSession(s: AisleSession): void {
  current = s
}

export function loadAisleSession(now: number = Date.now()): AisleSession | null {
  if (!current || now - current.savedAt > AISLE_SESSION_TTL_MS) return null
  return current
}

export function clearAisleSession(): void {
  current = null
}
