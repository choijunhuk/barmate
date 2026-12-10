import { useRatingStore, type RatedKind } from '../../stores/useRatingStore'

export default function PersonalRating({ kind, id }: { kind: RatedKind; id: string }) {
  const score = useRatingStore((state) => state.ratings[`${kind}:${id}`])
  const error = useRatingStore((state) => state.error)
  const rate = useRatingStore((state) => state.rate)

  return (
    <section className="mt-4 rounded-2xl border border-line bg-surface px-4 py-3" aria-label="내 별점">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-ink">내 별점</h2>
          <p className="text-xs text-muted">내 취향 추천에 반영돼요</p>
        </div>
        <div className="flex items-center" role="group" aria-label="내 별점 선택">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => rate(kind, id, n)}
              aria-label={`${n}점 주기`}
              aria-pressed={score === n}
              className={`grid h-11 w-9 place-items-center text-2xl transition active:scale-110 ${
                n <= (score ?? 0) ? 'text-amber-500' : 'text-faint'
              }`}
            >
              ★
            </button>
          ))}
        </div>
      </div>
      {score !== undefined && (
        <div className="mt-1 flex items-center justify-between text-xs">
          <span className="text-muted">{score}점 저장됨</span>
          <button type="button" onClick={() => rate(kind, id, null)} className="min-h-11 px-2 text-wine-700">
            별점 지우기
          </button>
        </div>
      )}
      {error && <p role="alert" className="mt-1 text-xs text-red-700">{error}</p>}
    </section>
  )
}
