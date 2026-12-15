import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import {
  AI_KEY_STORAGE,
  clearAiKey,
  isKeyRemembered,
  loadAiKey,
  maskKey,
  saveAiKey,
} from './keyStore'

describe('keyStore', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
  })
  afterEach(() => vi.restoreAllMocks())

  it('remember=true면 localStorage에 trim해서 저장', () => {
    saveAiKey({ provider: 'gemini', apiKey: '  AIza-test-1234  ' }, true)
    expect(loadAiKey()).toEqual({ provider: 'gemini', apiKey: 'AIza-test-1234' })
    expect(localStorage.getItem(AI_KEY_STORAGE)).not.toBeNull()
    expect(sessionStorage.getItem(AI_KEY_STORAGE)).toBeNull()
    expect(isKeyRemembered()).toBe(true)
  })

  it('remember=false면 sessionStorage에만, 기존 localStorage 사본 제거', () => {
    saveAiKey({ provider: 'claude', apiKey: 'sk-ant-1' }, true)
    saveAiKey({ provider: 'claude', apiKey: 'sk-ant-2' }, false)
    expect(localStorage.getItem(AI_KEY_STORAGE)).toBeNull()
    expect(loadAiKey()).toEqual({ provider: 'claude', apiKey: 'sk-ant-2' })
    expect(isKeyRemembered()).toBe(false)
  })

  it('기존 저장소 삭제가 실패하면 전환을 거부하고 기존 키를 유지한다', () => {
    saveAiKey({ provider: 'gemini', apiKey: 'old' }, true)
    const removeItem = Storage.prototype.removeItem
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(function (this: Storage, key: string) {
      if (this === localStorage) throw new Error('blocked')
      removeItem.call(this, key)
    })
    expect(saveAiKey({ provider: 'gemini', apiKey: 'new' }, false)).toBe(false)
    expect(loadAiKey()).toEqual({ provider: 'gemini', apiKey: 'old' })
    expect(sessionStorage.getItem(AI_KEY_STORAGE)).toBeNull()
  })

  it('키 삭제가 실패하면 false를 반환한다', () => {
    saveAiKey({ provider: 'gemini', apiKey: 'old' }, true)
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => { throw new Error('blocked') })
    expect(clearAiKey()).toBe(false)
    expect(loadAiKey()).toEqual({ provider: 'gemini', apiKey: 'old' })
  })

  it('깨진 JSON은 null을 돌려주고 값을 지운다', () => {
    localStorage.setItem(AI_KEY_STORAGE, '{oops')
    expect(loadAiKey()).toBeNull()
    expect(localStorage.getItem(AI_KEY_STORAGE)).toBeNull()
  })

  it('모르는 제공사·빈 키는 null', () => {
    localStorage.setItem(AI_KEY_STORAGE, JSON.stringify({ provider: 'openai', apiKey: 'x' }))
    expect(loadAiKey()).toBeNull()
    localStorage.setItem(AI_KEY_STORAGE, JSON.stringify({ provider: 'gemini', apiKey: '' }))
    expect(loadAiKey()).toBeNull()
  })

  it('저장 성공은 true, 저장소가 throw하면 false', () => {
    expect(saveAiKey({ provider: 'gemini', apiKey: 'k' }, true)).toBe(true)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota')
    })
    expect(saveAiKey({ provider: 'gemini', apiKey: 'k2' }, true)).toBe(false)
    expect(saveAiKey({ provider: 'gemini', apiKey: 'k2' }, false)).toBe(false)
    expect(loadAiKey()).toEqual({ provider: 'gemini', apiKey: 'k' })
  })

  it('공백뿐인 키 저장은 거부', () => {
    expect(() => saveAiKey({ provider: 'gemini', apiKey: '   ' }, true)).toThrow()
  })

  it('clearAiKey는 두 저장소 모두 비운다', () => {
    saveAiKey({ provider: 'gemini', apiKey: 'k' }, true)
    clearAiKey()
    expect(loadAiKey()).toBeNull()
    saveAiKey({ provider: 'gemini', apiKey: 'k' }, false)
    clearAiKey()
    expect(loadAiKey()).toBeNull()
  })

  it('maskKey는 끝 4자리만 보인다', () => {
    expect(maskKey('AIzaSyABCD1234')).toBe('••••1234')
    expect(maskKey('abc')).toBe('••••')
  })
})
