// 실제 시드 데이터 기반 통합 검증 — Phase 3 게이트
import { describe, it, expect } from 'vitest'
import { findPairingsForFood } from './pairing'
import type { Pairing, Wine } from '../types'
import winesJson from '../data/seed/wines.json'
import pairingsJson from '../data/seed/pairings.json'

const wines = winesJson as Wine[]
const pairings = pairingsJson as Pairing[]

describe('시드 페어링 (실데이터)', () => {
  it('치킨 검색 → specific(스파클링 계열 와인)이 존재하고 category보다 위 그룹', () => {
    const r = findPairingsForFood(pairings, wines, '치킨')
    expect(r.specific.length).toBeGreaterThan(0)
    expect(r.category.length).toBeGreaterThan(0)
    // specific 그룹의 모든 항목이 4점 이상 (스펙: 4점+만 specific)
    expect(r.specific.every((s) => s.pairing.match_score >= 4)).toBe(true)
  })

  it('삼겹살 → specific 레드 존재', () => {
    const r = findPairingsForFood(pairings, wines, '삼겹살')
    expect(r.specific.length).toBeGreaterThan(0)
    expect(r.specific[0].wine.type).toBe('red')
  })

  it('모든 specific 페어링의 wine_id가 실존', () => {
    const ids = new Set(wines.map((w) => w.id))
    const broken = pairings.filter(
      (p) => p.match_level === 'specific' && (!p.wine_id || !ids.has(p.wine_id)),
    )
    expect(broken).toEqual([])
  })
})
