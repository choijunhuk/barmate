// 오타 보정 — 한글을 자모로 풀어 비교한다. '론디이즈'와 '론디아즈'는 자모 하나 차이다.

const jamo = (t: string) => [...t.normalize('NFD')]

// 자모 6개마다 오타 하나까지. 짧은 이름('이도')은 다른 술과 헷갈리므로 고치지 않는다.
const allowed = (length: number) => Math.floor(length / 6)

function distance(a: string[], b: string[], limit: number): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1
  let row = b.map((_, j) => j + 1)
  row.unshift(0)
  for (let i = 0; i < a.length; i++) {
    const next = [i + 1]
    for (let j = 0; j < b.length; j++) {
      next.push(Math.min(next[j] + 1, row[j + 1] + 1, row[j] + (a[i] === b[j] ? 0 : 1)))
    }
    if (Math.min(...next) > limit) return limit + 1
    row = next
  }
  return row[b.length]
}

// input에 가장 가까운 후보들(같은 거리면 모두). 후보 key는 이미 다듬은 이름이어야 한다.
export function closest<T extends { key: string }>(input: string, candidates: readonly T[]): { hits: T[]; distance: number } {
  const a = jamo(input)
  let best = allowed(a.length)
  let hits: T[] = []
  if (!best) return { hits, distance: 0 }
  for (const c of candidates) {
    const b = jamo(c.key)
    const limit = Math.min(best, allowed(b.length))
    if (!limit) continue
    const d = distance(a, b, limit)
    if (d > limit) continue
    if (d < best) { best = d; hits = [] }
    hits.push(c)
  }
  return { hits, distance: best }
}
