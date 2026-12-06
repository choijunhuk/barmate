import { describe, expect, it } from 'vitest'
import { scrubKakaoBreadcrumb } from './sentry'

const KAKAO = 'https://dapi.kakao.com/v2/local/search/keyword.json?query=%EC%99%80%EC%9D%B8%EB%B0%94&x=126.97&y=37.56&radius=2000#frag'

describe('scrubKakaoBreadcrumb', () => {
  it('strips the query string and hash from a Kakao keyword xhr url', () => {
    const out = scrubKakaoBreadcrumb({ category: 'xhr', data: { url: KAKAO, method: 'GET', status_code: 200 } })
    expect(out.data?.url).toBe('https://dapi.kakao.com/v2/local/search/keyword.json')
    expect(JSON.stringify(out)).not.toMatch(/126\.97|37\.56|[?&]x=|[?&]y=/)
    expect(out.data?.method).toBe('GET')
  })

  it('strips fetch breadcrumbs on kakao.com subdomains', () => {
    const out = scrubKakaoBreadcrumb({ category: 'fetch', data: { url: 'https://a.b.kakao.com/p?x=1&y=2' } })
    expect(out.data?.url).toBe('https://a.b.kakao.com/p')
  })

  it('leaves a non-Kakao url unchanged', () => {
    const crumb = { category: 'xhr', data: { url: 'https://example.com/api?x=1&y=2' } }
    expect(scrubKakaoBreadcrumb(crumb)).toEqual({ category: 'xhr', data: { url: 'https://example.com/api?x=1&y=2' } })
  })

  it('does not treat lookalike hosts as Kakao', () => {
    const url = 'https://evilkakao.com/p?x=1'
    expect(scrubKakaoBreadcrumb({ category: 'xhr', data: { url } }).data?.url).toBe(url)
  })

  it('leaves non-xhr/fetch breadcrumbs untouched', () => {
    const crumb = { category: 'navigation', data: { url: KAKAO } }
    expect(scrubKakaoBreadcrumb(crumb).data?.url).toBe(KAKAO)
  })

  it('does not throw without data, without url, or with an unparsable url', () => {
    expect(() => scrubKakaoBreadcrumb({ category: 'xhr' })).not.toThrow()
    expect(() => scrubKakaoBreadcrumb({ category: 'fetch', data: {} })).not.toThrow()
    expect(scrubKakaoBreadcrumb({ category: 'xhr', data: { url: 'not a url' } }).data?.url).toBe('not a url')
  })
})
