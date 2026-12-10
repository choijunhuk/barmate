import { useState } from 'react'
import { formatKrw } from './WineCard'

interface PricePoint {
  date: string
  price: number
}

const PERIODS = [
  { label: '90일', days: 90 },
  { label: '180일', days: 180 },
  { label: '전체', days: null },
] as const

export default function PriceHistoryChart({ points }: { points: PricePoint[] }) {
  const [period, setPeriod] = useState<number | null>(null)
  const cutoff = new Date()
  if (period !== null) cutoff.setDate(cutoff.getDate() - period)
  const cutoffDate = cutoff.toISOString().slice(0, 10)
  const visible = period === null ? points : points.filter((point) => point.date >= cutoffDate)
  const prices = visible.map((point) => point.price)
  const min = Math.min(...prices)
  const max = Math.max(...prices)
  const start = Date.parse(`${visible[0]?.date}T00:00:00Z`)
  const end = Date.parse(`${visible.at(-1)?.date}T00:00:00Z`)
  const coordinates = visible.map((point) => ({
    x: visible.length === 1 ? 160 : 10 + (300 * (Date.parse(`${point.date}T00:00:00Z`) - start)) / (end - start),
    y: min === max ? 64 : 114 - (100 * (point.price - min)) / (max - min),
  }))

  return (
    <section className="mt-3 rounded-2xl border border-line bg-surface p-4" aria-label="가격 기록 그래프">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-ink">가격 기록</h3>
        <div className="flex gap-1" role="group" aria-label="가격 기록 기간">
          {PERIODS.map(({ label, days }) => (
            <button
              key={label}
              type="button"
              aria-pressed={period === days}
              onClick={() => setPeriod(days)}
              className={`rounded-full px-2.5 py-1 text-xs ${period === days ? 'bg-wine-600 text-white' : 'bg-surface-2 text-muted'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="mt-4 text-sm text-muted">이 기간에 기록된 가격이 없어요.</p>
      ) : (
        <>
          <p className="mt-2 text-xs text-muted">
            {visible.length}일의 기록 · 최저 {formatKrw(min)} · 최고 {formatKrw(max)}
          </p>
          {visible.length === 1 ? (
            <p className="mt-4 text-center text-sm text-muted">
              {visible[0].date} · {formatKrw(visible[0].price)}
            </p>
          ) : (
            <>
              <div className="mt-3 flex items-stretch gap-2">
                <div className="flex shrink-0 flex-col justify-between py-1 text-[10px] text-faint" aria-hidden="true">
                  <span>{formatKrw(max)}</span>
                  <span>{formatKrw(min)}</span>
                </div>
                <svg className="h-32 min-w-0 flex-1 overflow-visible" viewBox="0 0 320 128" role="img" aria-label="기록 날짜별 최저가 추이">
                  <title>기록 날짜별 최저가 추이</title>
                  <desc>{visible.map((point) => `${point.date} ${formatKrw(point.price)}`).join(', ')}</desc>
                  <path d="M 10 14 H 310 M 10 114 H 310" fill="none" stroke="var(--color-line)" strokeWidth="1" />
                  <polyline
                    points={coordinates.map(({ x, y }) => `${x},${y}`).join(' ')}
                    fill="none"
                    stroke="var(--color-wine-500)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {coordinates.map(({ x, y }, index) => (
                    <circle key={visible[index].date} cx={x} cy={y} r="4" fill="var(--color-wine-600)" stroke="var(--color-surface)" strokeWidth="2" />
                  ))}
                </svg>
              </div>
              <div className="ml-16 flex justify-between text-[10px] text-faint">
                <span>{visible[0].date}</span>
                <span>{visible.at(-1)?.date}</span>
              </div>
            </>
          )}
          <details className="mt-3 text-xs text-muted">
            <summary className="cursor-pointer">날짜별 가격 보기</summary>
            <ul className="mt-2 space-y-1">
              {visible.map((point) => (
                <li key={point.date} className="flex justify-between gap-3">
                  <time dateTime={point.date}>{point.date}</time>
                  <span>{formatKrw(point.price)}</span>
                </li>
              ))}
            </ul>
          </details>
          <p className="mt-2 text-[11px] text-faint">각 점은 해당 날짜에 기록된 채널 중 최저가예요.</p>
        </>
      )}
    </section>
  )
}
