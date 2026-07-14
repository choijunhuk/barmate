import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { CellarEntry } from '../../types'
import { data } from '../../lib/data'
import { cellarStats } from '../../lib/cellar'
import { weeklyAlcohol, WEEKLY_LOW_RISK_GRAMS } from '../../lib/alcohol'
import { formatKrw, TYPE_LABEL } from '../../components/ui/WineCard'
import { Empty, Loading } from '../../components/ui/states'
import { useWineStore } from '../../stores/useWineStore'
import { useBarStore } from '../../stores/useBarStore'

const TYPE_EMOJI: Record<string, string> = {
  red: '🍷',
  white: '🥂',
  sparkling: '🍾',
  dessert: '🍯',
  rose: '🌸',
  spirit: '🥃',
  cocktail: '🍸',
  custom: '✍️',
}

const EXTRA_TYPE_LABEL: Record<string, string> = {
  spirit: '스피릿',
  cocktail: '칵테일',
  custom: '직접 입력',
}

export default function CellarStatsPage() {
  const [entries, setEntries] = useState<CellarEntry[] | null>(null)
  const { wines, load } = useWineStore()
  const { spirits, cocktails, load: loadBar } = useBarStore()

  useEffect(() => {
    void load()
    void loadBar()
    void data.listCellarEntries().then(setEntries)
  }, [load, loadBar])

  const stats = useMemo(
    () => (entries ? cellarStats(entries, wines, spirits, cocktails) : null),
    [entries, wines, spirits, cocktails],
  )
  const weekly = useMemo(
    () => (entries ? weeklyAlcohol(entries, wines, spirits, cocktails).slice(-4) : []),
    [entries, wines, spirits, cocktails],
  )

  if (!entries || !stats) return <Loading />

  const maxMonth = Math.max(1, ...stats.byMonth.map((m) => m.count))

  return (
    <div className="p-4">
      <div className="flex items-center gap-2 px-1">
        <Link to="/cellar" className="text-gray-400" aria-label="셀러로 돌아가기">
          ←
        </Link>
        <h1 className="text-xl font-bold">내 와인 통계</h1>
      </div>

      {stats.total === 0 ? (
        <Empty emoji="📊" title="기록이 쌓이면 통계가 나와요" />
      ) : (
        <>
          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl bg-white p-4 shadow-sm">
              <p className="text-2xl font-bold text-wine-700">{stats.total}</p>
              <p className="text-xs text-gray-400">마신 병</p>
            </div>
            <div className="rounded-2xl bg-white p-4 shadow-sm">
              <p className="text-2xl font-bold text-wine-700">
                {stats.avgRating?.toFixed(1) ?? '-'}
              </p>
              <p className="text-xs text-gray-400">평균 별점</p>
            </div>
            <div className="rounded-2xl bg-white p-4 shadow-sm">
              <p className="text-lg font-bold text-wine-700">
                {stats.avgPrice ? formatKrw(stats.avgPrice) : '-'}
              </p>
              <p className="text-xs text-gray-400">평균 가격</p>
            </div>
          </div>

          <section className="mt-5 rounded-2xl bg-white p-4 shadow-sm">
            <h2 className="text-sm font-bold text-gray-700">타입 분포</h2>
            <div className="mt-3 space-y-2">
              {Object.entries(stats.byType).map(([type, count]) => (
                <div key={type} className="flex items-center gap-2 text-sm">
                  <span className="w-16 shrink-0 text-xs text-gray-500">
                    {TYPE_EMOJI[type]}{' '}
                    {EXTRA_TYPE_LABEL[type] ?? TYPE_LABEL[type as keyof typeof TYPE_LABEL]}
                  </span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-gray-100">
                    <div
                      className="h-full rounded-full bg-wine-400"
                      style={{ width: `${(count! / stats.total) * 100}%` }}
                    />
                  </div>
                  <span className="w-6 text-right text-xs text-gray-400">{count}</span>
                </div>
              ))}
            </div>
          </section>

          {weekly.length > 0 && (
            <section className="mt-4 rounded-2xl bg-white p-4 shadow-sm">
              <h2 className="text-sm font-bold text-gray-700">주간 알코올 (추정)</h2>
              <p className="mt-0.5 text-[11px] text-gray-400">
                기록 1건 = 1잔 가정 · 순수 알코올 환산 · 저위험 기준 주 {WEEKLY_LOW_RISK_GRAMS}g
              </p>
              <div className="mt-2 space-y-1.5">
                {weekly.map((w) => (
                  <div key={w.weekStart} className="flex items-center gap-2 text-xs">
                    <span className="w-16 shrink-0 text-gray-500">{w.weekStart.slice(5)}주</span>
                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-gray-100">
                      <div
                        className={`h-full rounded-full ${w.overLowRisk ? 'bg-amber-400' : 'bg-green-400'}`}
                        style={{
                          width: `${Math.min(100, (w.grams / (WEEKLY_LOW_RISK_GRAMS * 1.5)) * 100)}%`,
                        }}
                      />
                    </div>
                    <span className="w-20 text-right text-gray-500">
                      {w.drinks}잔 · {w.grams}g
                    </span>
                  </div>
                ))}
              </div>
              {weekly.some((w) => w.overLowRisk) && (
                <p className="mt-2 rounded-lg bg-gray-50 p-2 text-[11px] text-gray-500">
                  참고: 최근 저위험 기준을 넘은 주가 있어요. 물과 함께, 천천히 즐기세요.
                </p>
              )}
            </section>
          )}

          <section className="mt-4 rounded-2xl bg-white p-4 shadow-sm">
            <h2 className="text-sm font-bold text-gray-700">월별 기록</h2>
            <div className="mt-3 flex items-end gap-1.5" style={{ height: 80 }}>
              {stats.byMonth.slice(-8).map((m) => (
                <div key={m.month} className="flex flex-1 flex-col items-center gap-1">
                  <div
                    className="w-full rounded-t bg-wine-300"
                    style={{ height: `${(m.count / maxMonth) * 60}px` }}
                  />
                  <span className="text-[9px] text-gray-400">{m.month.slice(5)}월</span>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  )
}
