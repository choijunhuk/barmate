import type { DrinkKind } from './ai/menu'

// 메뉴판 스캔에서 고른 술을 /cellar로 넘길 때 location.state.addDrink에 담는 값
export interface AddDrink {
  name: string
  kind?: DrinkKind
  id?: string
  photo?: File
}

const KINDS: readonly DrinkKind[] = ['wine', 'spirit', 'cocktail']
const NAME_MAX = 80

export function parseAddDrink(value: unknown): AddDrink | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
  const v = value as Record<string, unknown>
  if (typeof v.name !== 'string') return null
  const name = v.name.trim()
  if (name.length < 1 || name.length > NAME_MAX) return null
  const kind = KINDS.find((k) => k === v.kind)
  const photo = v.photo instanceof File && v.photo.type.startsWith('image/') && v.photo.size <= 5 * 1024 * 1024 ? v.photo : undefined
  if (kind && typeof v.id === 'string' && v.id.length > 0) return { name, kind, id: v.id, ...(photo ? { photo } : {}) }
  return { name, ...(photo ? { photo } : {}) }
}
