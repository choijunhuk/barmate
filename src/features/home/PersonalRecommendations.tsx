import type { CellarEntry } from '../../types'
import { data } from '../../lib/data'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { personalRecommendations } from '../../lib/personalRecommendations'
import { useRatingStore } from '../../stores/useRatingStore'
import { useWineStore } from '../../stores/useWineStore'
import { useBarStore } from '../../stores/useBarStore'

export default function PersonalRecommendations() {
  const [entries, setEntries] = useState<CellarEntry[]>([])
  const [diaryError, setDiaryError] = useState(false)
  useEffect(() => {
    void data.listCellarEntries().then(setEntries).catch(() => setDiaryError(true))
  }, [])
  const ratings = useRatingStore((state) => state.ratings)
  const wines = useWineStore((state) => state.wines)
  const spirits = useBarStore((state) => state.spirits)
  const cocktails = useBarStore((state) => state.cocktails)
  const picks = useMemo(
    () => personalRecommendations(ratings, wines, spirits, cocktails, 3, entries),
    [ratings, wines, spirits, cocktails, entries],
  )

  if (Object.keys(ratings).length === 0 && entries.length === 0 && !diaryError) return null

  return (
    <section className="mt-5" aria-label="내 취향 기반 추천">
      <h2 className="px-1 text-base font-bold text-ink">★ 내 취향 기반 추천</h2>
      {diaryError && <p role="status" className="mt-2 text-sm text-muted">마신 기록을 읽지 못해 별점만 반영했어요.</p>}
      {picks.length ? (
        <div className="mt-2 grid gap-2">
          {picks.map((pick) => (
            <Link
              key={`${pick.kind}:${pick.id}`}
              to={`/${pick.kind}/${pick.id}`}
              className="rounded-2xl border border-line bg-surface px-4 py-3 shadow-sm"
            >
              <span className="text-sm font-semibold text-ink">{pick.name}</span>
              <p className="mt-0.5 text-xs text-muted">{pick.reason}</p>
            </Link>
          ))}
        </div>
      ) : (
        <p className="mt-2 rounded-2xl bg-surface-2 px-4 py-3 text-sm text-muted">
          {Object.values(ratings).some((score) => score >= 4) || entries.some((entry) => entry.rating >= 4)
            ? '비슷한 항목을 모두 평가했어요. 다른 종류도 평가해 보세요.'
            : '마음에 든 술이나 칵테일을 4점 이상으로 평가하거나 기록하면 비슷한 항목을 골라드려요.'}
        </p>
      )}
    </section>
  )
}
