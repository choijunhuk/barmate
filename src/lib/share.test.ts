import { describe, it, expect } from 'vitest'
import { compatibility, decodeProfile, encodeProfile, midpointTaste } from './share'
import type { UserProfile } from '../types'

const profile: UserProfile = {
  user_id: 'secret-user-id',
  taste_sweetness: 4,
  taste_acidity: 2,
  taste_body: 3,
  taste_adventure: 5,
  budget_default: 30000,
  onboarding_completed: true,
}

describe('share', () => {
  it('인코딩 → 디코딩 왕복', () => {
    const decoded = decodeProfile(encodeProfile(profile))
    expect(decoded).toEqual({
      taste_sweetness: 4,
      taste_acidity: 2,
      taste_body: 3,
      taste_adventure: 5,
    })
  })

  // Phase 8 게이트: 개인정보 미노출
  it('공유 코드에 user_id/예산 등 개인정보 미포함', () => {
    const code = encodeProfile(profile)
    const raw = atob(code.replace(/-/g, '+').replace(/_/g, '/'))
    expect(raw).not.toContain('secret-user-id')
    expect(raw).not.toContain('30000')
    expect(Object.keys(JSON.parse(raw)).sort()).toEqual(['a', 'b', 's', 'v'])
  })

  it('손상된 코드 → null', () => {
    expect(decodeProfile('garbage!!!')).toBeNull()
    expect(decodeProfile(btoa('{"s":99}'))).toBeNull()
  })

  it('동일 취향 궁합 100%', () => {
    const t = decodeProfile(encodeProfile(profile))!
    expect(compatibility(t, t)).toBe(100)
  })

  it('정반대 취향 궁합 0%', () => {
    expect(
      compatibility(
        { taste_sweetness: 1, taste_acidity: 1, taste_body: 1, taste_adventure: 1 },
        { taste_sweetness: 5, taste_acidity: 5, taste_body: 5, taste_adventure: 5 },
      ),
    ).toBe(0)
  })

  it('중간 취향 계산', () => {
    const mid = midpointTaste(
      { taste_sweetness: 1, taste_acidity: 3, taste_body: 5, taste_adventure: 1 },
      { taste_sweetness: 5, taste_acidity: 3, taste_body: 1, taste_adventure: 2 },
    )
    expect(mid).toEqual({
      taste_sweetness: 3,
      taste_acidity: 3,
      taste_body: 3,
      taste_adventure: 2,
    })
  })
})
