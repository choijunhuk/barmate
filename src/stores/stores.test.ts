import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { data } from '../lib/data'
import { useWineStore } from './useWineStore'
import { useBarStore } from './useBarStore'
import { useProfileStore } from './useProfileStore'

// Node 25 실험적 webstorage 스텁이 jsdom localStorage를 가리고 동작도 안 함(--localstorage-file 미설정)
// → 테스트 전용 인메모리 구현으로 대체
const memStore = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => memStore.get(k) ?? null,
  setItem: (k: string, v: string) => void memStore.set(k, String(v)),
  removeItem: (k: string) => void memStore.delete(k),
  clear: () => memStore.clear(),
})

// 스토어 에러 시맨틱 회귀 게이트:
// - 실패 시 error 세팅 + loaded=false 유지 (페이지가 ErrorState 렌더)
// - error 상태에서 load()는 자동 재시도 금지 ([store] deps effect 무한루프 방지)
// - retry()만 에러를 지우고 재요청

beforeEach(() => {
  useWineStore.setState({ wines: [], pairings: [], loaded: false, error: null })
  useBarStore.setState({
    spirits: [],
    cocktails: [],
    recipes: [],
    ingredients: [],
    substitutions: [],
    inventory: [],
    loaded: false,
    error: null,
  })
  useProfileStore.setState({ profile: null, loaded: false, error: null })
  memStore.clear()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('useWineStore', () => {
  it('로컬 시드 로드 성공 — wines/pairings 채움, loaded=true', async () => {
    await useWineStore.getState().load()
    const s = useWineStore.getState()
    expect(s.loaded).toBe(true)
    expect(s.error).toBeNull()
    expect(s.wines.length).toBeGreaterThan(0)
    expect(s.pairings.length).toBeGreaterThan(0)
  })

  it('로드 실패 — error 세팅, loaded=false, 자동 재시도 차단, retry()만 재요청', async () => {
    const spy = vi.spyOn(data, 'listWines').mockRejectedValue(new Error('network down'))
    await useWineStore.getState().load()
    expect(useWineStore.getState().error).toBe('network down')
    expect(useWineStore.getState().loaded).toBe(false)

    // error 상태에서 load() 재호출 → 요청 안 나감 (무한루프 방지 가드)
    await useWineStore.getState().load()
    expect(spy).toHaveBeenCalledTimes(1)

    // retry()는 에러 지우고 재요청
    spy.mockRestore()
    await useWineStore.getState().retry()
    expect(useWineStore.getState().loaded).toBe(true)
    expect(useWineStore.getState().error).toBeNull()
  })
})

describe('useBarStore', () => {
  it('여러 화면에서 동시에 열어도 큰 카탈로그는 한 번만 요청한다', async () => {
    const spirits = vi.spyOn(data, 'listSpirits')
    await Promise.all([useBarStore.getState().load(), useBarStore.getState().load()])
    expect(spirits).toHaveBeenCalledTimes(1)
    expect(useBarStore.getState().spirits.length).toBeGreaterThan(1000)
  })

  it('로드 실패 → retry 성공 사이클', async () => {
    const spy = vi.spyOn(data, 'listSpirits').mockRejectedValue(new Error('boom'))
    await useBarStore.getState().load()
    expect(useBarStore.getState().error).toBe('boom')
    expect(useBarStore.getState().loaded).toBe(false)
    await useBarStore.getState().load()
    expect(spy).toHaveBeenCalledTimes(1) // 자동 재시도 없음

    spy.mockRestore()
    await useBarStore.getState().retry()
    expect(useBarStore.getState().loaded).toBe(true)
  })

  it('인벤토리 추가/삭제 라운드트립 (로컬 localStorage)', async () => {
    await useBarStore.getState().load()
    const ingredientId = useBarStore.getState().ingredients[0].id
    await useBarStore.getState().addItem(ingredientId)
    const added = useBarStore.getState().inventory.find((i) => i.ingredient_id === ingredientId)
    expect(added).toBeDefined()

    await useBarStore.getState().removeItem(added!.id)
    expect(
      useBarStore.getState().inventory.some((i) => i.ingredient_id === ingredientId),
    ).toBe(false)
  })

  it('canMakeContext — 보유 재료가 ownedIngredientIds에 반영', async () => {
    await useBarStore.getState().load()
    const ingredientId = useBarStore.getState().ingredients[0].id
    await useBarStore.getState().addItem(ingredientId)
    const ctx = useBarStore.getState().canMakeContext()
    expect(ctx.ownedIngredientIds.has(ingredientId)).toBe(true)
    expect(ctx.cocktails.length).toBeGreaterThan(0)
  })
})

describe('useProfileStore', () => {
  it('프로필 없음(신규 유저)은 에러 아님', async () => {
    await useProfileStore.getState().load()
    const s = useProfileStore.getState()
    expect(s.loaded).toBe(true)
    expect(s.profile).toBeNull()
    expect(s.error).toBeNull()
  })

  it('로드 실오류는 error로 구분 (신규 유저 오인 금지), 진행은 막지 않음', async () => {
    vi.spyOn(data, 'getProfile').mockRejectedValue(new Error('db down'))
    await useProfileStore.getState().load()
    const s = useProfileStore.getState()
    expect(s.loaded).toBe(true) // 앱 진행 가능
    expect(s.error).toBe('db down')
  })
})
