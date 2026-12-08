import { describe, it, expect, vi, beforeEach } from 'vitest'
import { PhotoError } from '../cellar'
import { UserFacingError } from '../errors'
import { aiAvailable, aiErrorView, chatWine, scanAisle, scanLabel, scanMenu, scanShelf, testAiKey } from './index'
import { AISLE_SYSTEM, AISLE_USER_TEXT } from './aisle'
import { MENU_SYSTEM, MENU_USER_TEXT } from './menu'
import { AiError } from './types'
import { saveAiKey } from './keyStore'
import { generate } from './providers'
import type { CanMakeContext } from '../canMake'
import type { Wine } from '../../types'

vi.mock('./providers', () => ({ generate: vi.fn() }))

const frontera: Wine = {
  id: 'frontera-cabernet-sauvignon',
  name_ko: '프론테라 카베르네 소비뇽',
  name_en: 'Frontera Cabernet Sauvignon',
  type: 'red',
  grape_varieties: ['카베르네 소비뇽'],
  country: '칠레',
  region: '',
  vintage_note: '',
  sweetness: 1,
  acidity: 3,
  body: 4,
  tannin: 4,
  abv: 13,
  avg_price_krw: 15000,
  price_tier: 'budget',
  description_ko: '',
  beginner_friendly: true,
  image_url: null,
  serving_temp_min: 16,
  serving_temp_max: 18,
  open_shelf_life_days: 5,
  glass_type: 'bordeaux',
  price_note: '',
}

const emptyCtx: CanMakeContext = {
  cocktails: [],
  recipes: [],
  ingredients: [],
  substitutions: [],
  ownedIngredientIds: new Set(),
}

vi.mock('../data', () => ({
  data: {
    listWines: vi.fn(async () => [frontera]),
    listSpirits: vi.fn(async () => []),
    listIngredients: vi.fn(async () => []),
  },
}))

const photo = () => new Blob(['x'], { type: 'image/jpeg' })

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  vi.mocked(generate).mockReset()
})

describe('AI 공개 API', () => {
  it('키가 있어야 aiAvailable', () => {
    expect(aiAvailable()).toBe(false)
    saveAiKey({ provider: 'gemini', apiKey: 'k' }, true)
    expect(aiAvailable()).toBe(true)
  })

  it('chatWine: 후보 밖 추천을 걸러서 돌려준다', async () => {
    saveAiKey({ provider: 'gemini', apiKey: 'k' }, true)
    vi.mocked(generate).mockResolvedValue(
      JSON.stringify({
        reply: '이거요',
        recommendations: [
          { wine_id: 'frontera-cabernet-sauvignon', reason: '가성비' },
          { wine_id: 'made-up', reason: 'x' },
        ],
      }),
    )
    const r = await chatWine('3만원 이하 레드', { wines: [frontera], canMake: emptyCtx })
    expect(r.recommendations).toEqual([{ wine_id: 'frontera-cabernet-sauvignon', reason: '가성비' }])
    expect(vi.mocked(generate).mock.calls[0][1].system).toContain('frontera-cabernet-sauvignon')
  })

  it('chatWine: 검증 실패·빈 후보는 AI를 부르지 않는다', async () => {
    saveAiKey({ provider: 'gemini', apiKey: 'k' }, true)
    await expect(chatWine('  ', { wines: [frontera], canMake: emptyCtx })).rejects.toThrow(
      '메시지가 비어 있어요',
    )
    const r = await chatWine('추천', { wines: [], canMake: emptyCtx })
    expect(r.reply).toBe('조건에 맞는 와인이 없어요. 예산이나 타입을 바꿔볼까요?')
    expect(generate).not.toHaveBeenCalled()
  })

  it('chatWine: 500자 초과 질문의 "너무 길어요"가 aiErrorView를 거쳐도 보인다', async () => {
    saveAiKey({ provider: 'gemini', apiKey: 'k' }, true)
    const err = await chatWine('가'.repeat(501), { wines: [frontera], canMake: emptyCtx }).catch((e: unknown) => e)
    expect(aiErrorView(err, '답변 생성에 실패했어요. 다시 물어봐 주세요 🙏').message).toBe('질문이 너무 길어요')
    expect(generate).not.toHaveBeenCalled()
  })

  it('네트워크 실패는 기능별 문구가 아니라 공통 연결 안내', async () => {
    saveAiKey({ provider: 'gemini', apiKey: 'k' }, true)
    vi.mocked(generate).mockRejectedValue(new AiError('network'))
    const NET = '인터넷 연결이 불안정해요. 연결을 확인하고 다시 시도해주세요'
    await expect(chatWine('추천', { wines: [frontera], canMake: emptyCtx })).rejects.toThrow(NET)
    const menu = await scanMenu(photo()).catch((e) => e)
    expect(menu).toMatchObject({ kind: 'network', message: NET })
  })

  it('제공사 에러는 사용자 문구로 바뀐다', async () => {
    saveAiKey({ provider: 'gemini', apiKey: 'k' }, true)
    vi.mocked(generate).mockRejectedValue(new AiError('rate_limited'))
    await expect(chatWine('추천', { wines: [frontera], canMake: emptyCtx })).rejects.toThrow(
      'AI 회사 사용 한도에 걸렸어요. 잠시 후 다시 시도해주세요',
    )
    vi.mocked(generate).mockRejectedValue(new AiError('bad_response'))
    await expect(chatWine('추천', { wines: [frontera], canMake: emptyCtx })).rejects.toThrow(
      '답변 생성에 실패했어요. 다시 물어봐 주세요 🙏',
    )
  })

  it('scanLabel: 병마다 DB와 매칭하고, 못 읽었으면 빈 배열', async () => {
    saveAiKey({ provider: 'claude', apiKey: 'k' }, true)
    vi.mocked(generate).mockResolvedValue(
      JSON.stringify({
        items: [
          { kind: 'wine', name_en: 'Frontera Cabernet Sauvignon 2022', confidence: 'high' },
          { kind: 'spirit', name_en: 'Old Parr 12 Year Old', category: 'whisky', confidence: 'medium' },
        ],
      }),
    )
    const r = await scanLabel(photo())
    expect(r.map((x) => [x.matched_wine_id, x.matched_spirit_id])).toEqual([
      ['frontera-cabernet-sauvignon', null],
      [null, null],
    ])
    vi.mocked(generate).mockResolvedValue('{"items": []}')
    expect(await scanLabel(photo())).toEqual([])
  })

  it('aiErrorView: 키 오류면 설정 링크', () => {
    expect(
      aiErrorView(new AiError('invalid_key', '키가 올바르지 않아요. 설정에서 확인해주세요'), 'fb'),
    ).toEqual({ message: '키가 올바르지 않아요. 설정에서 확인해주세요', showSettingsLink: true })
  })

  it('aiErrorView: AiError·UserFacingError(PhotoError 포함) 문구는 그대로, 다른 Error는 기본 문구', () => {
    expect(aiErrorView(new AiError('rate_limited', '한도'), 'fb')).toEqual({ message: '한도', showSettingsLink: false })
    expect(aiErrorView(new UserFacingError('안내 문구'), 'fb')).toEqual({ message: '안내 문구', showSettingsLink: false })
    expect(aiErrorView(new PhotoError('사진 문구'), 'fb')).toEqual({ message: '사진 문구', showSettingsLink: false })
    expect(aiErrorView(new Error('The source image could not be decoded.'), 'fb')).toEqual({
      message: 'fb',
      showSettingsLink: false,
    })
    expect(aiErrorView('nope', 'fb')).toEqual({ message: 'fb', showSettingsLink: false })
  })

  it('키가 없으면 invalid_key로 등록 안내하고 AI를 부르지 않는다', async () => {
    const err = await scanLabel(photo()).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(AiError)
    expect((err as AiError).kind).toBe('invalid_key')
    expect((err as AiError).message).toBe('먼저 설정에서 AI 키를 등록해주세요')
    expect(generate).not.toHaveBeenCalled()
  })

  it('AI가 깨진 JSON(null 병)을 줘도 원시 JS 에러가 새지 않는다', async () => {
    saveAiKey({ provider: 'gemini', apiKey: 'k' }, true)
    vi.mocked(generate).mockResolvedValue(JSON.stringify({ bottles: [null] }))
    const err = await scanShelf(photo()).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(AiError)
    expect((err as AiError).kind).toBe('bad_response')
    expect((err as AiError).message).toBe('선반을 읽지 못했어요. 병 라벨이 보이게 다시 찍어주세요 📷')
  })

  it('testAiKey: JSON이 아니어도 텍스트가 오면 resolve', async () => {
    vi.mocked(generate).mockResolvedValue('ok')
    await expect(testAiKey({ provider: 'gemini', apiKey: 'k' })).resolves.toBeUndefined()
    vi.mocked(generate).mockResolvedValue('{"ok": true}')
    await expect(testAiKey({ provider: 'gemini', apiKey: 'k' })).resolves.toBeUndefined()
  })

  it('testAiKey: 제공사 에러는 사용자 문구로 reject', async () => {
    vi.mocked(generate).mockRejectedValue(new AiError('bad_response'))
    await expect(testAiKey({ provider: 'gemini', apiKey: 'k' })).rejects.toBeInstanceOf(AiError)
  })
})

describe('scanMenu', () => {
  const MENU_FAIL = '메뉴판을 읽지 못했어요. 글씨가 잘 보이게 다시 찍어주세요 📷'

  it('사진과 고정 지시문만 보낸다', async () => {
    saveAiKey({ provider: 'gemini', apiKey: 'k' }, true)
    vi.mocked(generate).mockResolvedValue('{"items":[{"name":"Negroni","kind":"cocktail"}]}')
    const items = await scanMenu(photo())
    expect(generate).toHaveBeenCalledWith(
      { provider: 'gemini', apiKey: 'k' },
      {
        system: MENU_SYSTEM,
        text: MENU_USER_TEXT,
        image: { base64: expect.any(String), mediaType: 'image/jpeg' },
        maxTokens: 3000,
      },
    )
    expect(items).toEqual([expect.objectContaining({ name: 'Negroni', kind: 'cocktail' })])
  })

  it('코드펜스로 감싼 응답도 읽는다', async () => {
    saveAiKey({ provider: 'gemini', apiKey: 'k' }, true)
    vi.mocked(generate).mockResolvedValue('```json\n{"items":[{"name":"Mojito"}]}\n```')
    const items = await scanMenu(photo())
    expect(items).toEqual([expect.objectContaining({ name: 'Mojito', kind: 'other' })])
  })

  it('키가 없으면 invalid_key AiError', async () => {
    await expect(scanMenu(photo())).rejects.toMatchObject({ kind: 'invalid_key' })
    expect(generate).not.toHaveBeenCalled()
  })

  it('제공사 실패·깨진 JSON은 메뉴 문구의 AiError', async () => {
    saveAiKey({ provider: 'gemini', apiKey: 'k' }, true)
    vi.mocked(generate).mockRejectedValue(new Error('boom'))
    const failed = await scanMenu(photo()).catch((e) => e)
    expect(failed).toBeInstanceOf(AiError)
    expect(failed).toMatchObject({ kind: 'bad_response', message: MENU_FAIL })

    vi.mocked(generate).mockResolvedValue('no json')
    const broken = await scanMenu(photo()).catch((e) => e)
    expect(broken).toBeInstanceOf(AiError)
    expect(broken).toMatchObject({ kind: 'bad_response', message: MENU_FAIL })
  })
})

describe('scanAisle', () => {
  const AISLE_FAIL = '진열대를 읽지 못했어요. 라벨과 가격표가 보이게 다시 찍어주세요 📷'

  it('사진과 고정 지시문만 보낸다', async () => {
    saveAiKey({ provider: 'gemini', apiKey: 'k' }, true)
    vi.mocked(generate).mockResolvedValue(
      '{"items":[{"name":"Johnnie Walker Red Label","kind":"spirit","price_krw":36900,"volume_ml":1000}]}',
    )
    const items = await scanAisle(photo())
    expect(generate).toHaveBeenCalledWith(
      { provider: 'gemini', apiKey: 'k' },
      {
        system: AISLE_SYSTEM,
        text: AISLE_USER_TEXT,
        image: { base64: expect.any(String), mediaType: 'image/jpeg' },
        maxTokens: 2500,
      },
    )
    expect(items).toEqual([
      { name: 'Johnnie Walker Red Label', name_ko: null, kind: 'spirit', price_krw: 36900, volume_ml: 1000 },
    ])
  })

  it('키가 없으면 invalid_key AiError', async () => {
    await expect(scanAisle(photo())).rejects.toMatchObject({ kind: 'invalid_key' })
    expect(generate).not.toHaveBeenCalled()
  })

  it('제공사 실패·깨진 JSON은 진열대 문구의 AiError', async () => {
    saveAiKey({ provider: 'gemini', apiKey: 'k' }, true)
    vi.mocked(generate).mockRejectedValue(new Error('boom'))
    await expect(scanAisle(photo())).rejects.toMatchObject({ kind: 'bad_response', message: AISLE_FAIL })
    vi.mocked(generate).mockResolvedValue('no json')
    await expect(scanAisle(photo())).rejects.toMatchObject({ kind: 'bad_response', message: AISLE_FAIL })
  })
})
