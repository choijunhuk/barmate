import type { MenuItem } from '../../lib/ai/menu'

// 메뉴판 스캔 결과를 화면을 닫았다 다시 열 때까지만 기억한다.
// 모듈 메모리에만 두므로 새로고침하면 사라진다(localStorage·서버·URL에 넣지 않는다).

export const MENU_SESSION_TTL_MS = 3 * 60 * 60 * 1000

export interface MenuSession {
  placeId: string | null
  items: MenuItem[]
  pages: number
  savedAt: number
}

let current: MenuSession | null = null

export function saveMenuSession(s: MenuSession): void {
  current = s
}

export function loadMenuSession(placeId: string | null, now: number = Date.now()): MenuSession | null {
  if (!current || current.placeId !== placeId) return null
  if (now - current.savedAt > MENU_SESSION_TTL_MS) return null
  return current
}

export function clearMenuSession(): void {
  current = null
}
