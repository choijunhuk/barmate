import { beforeEach, describe, expect, it } from 'vitest'
import { clearDraft, draftKey, latestDraftKey, readDraft, saveDraft, type ReviewDraft } from './reviewDraft'

const draft: ReviewDraft = {
  selection: { kind: 'spirit', id: 'midori-melon', name: '미도리' },
  customName: '', rating: 5, oneLiner: '달콤해요', tags: '멜론', place: null,
}

beforeEach(() => localStorage.clear())

describe('review drafts', () => {
  it('keeps separate scanned bottles and clears only saved one', () => {
    const first = draftKey('spirit:midori-melon')
    const second = draftKey('custom:unknown')
    expect(saveDraft(first, draft)).toBe(true)
    expect(saveDraft(second, { ...draft, selection: null, customName: '새 술' })).toBe(true)
    expect(latestDraftKey()).toBe(second)
    expect(readDraft(first)).toMatchObject(draft)
    clearDraft(second)
    expect(readDraft(second)).toBeNull()
    expect(latestDraftKey()).toBe(first)
    expect(readDraft(first)).toMatchObject(draft)
  })

  it('rejects corrupted draft data', () => {
    const key = draftKey('manual')
    localStorage.setItem(key, '{"rating":0}')
    expect(readDraft(key)).toBeNull()
  })
})
