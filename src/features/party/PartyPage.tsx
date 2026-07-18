import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { planParty, planWelcomeCocktail } from '../../lib/party'
import { listFoodNames } from '../../lib/pairing'
import WineCard, { formatKrw } from '../../components/ui/WineCard'
import { ErrorState, ListSkeleton } from '../../components/ui/states'
import { Button } from '../../components/ui/primitives'
import { useWineStore } from '../../stores/useWineStore'
import { useBarStore } from '../../stores/useBarStore'

const BUDGETS = [50000, 100000, 150000, 300000]

export default function PartyPage() {
  const { wines, pairings, loaded, load, retry, error } = useWineStore()
  const bar = useBarStore()
  const [people, setPeople] = useState(4)
  const [menus, setMenus] = useState<string[]>([])
  const [budget, setBudget] = useState(100000)
  const [withWelcome, setWithWelcome] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  useEffect(() => {
    void load()
    void bar.load()
  }, [load, bar])

  const foodOptions = useMemo(() => listFoodNames(pairings).slice(0, 24), [pairings])
  const plan = useMemo(
    () => (submitted ? planParty(wines, pairings, { people, menus, budget }) : null),
    [submitted, wines, pairings, people, menus, budget],
  )
  const welcome = useMemo(
    () =>
      submitted && withWelcome
        ? planWelcomeCocktail(bar.cocktails, bar.recipes, bar.ingredients, people)
        : null,
    [submitted, withWelcome, bar.cocktails, bar.recipes, bar.ingredients, people],
  )

  if (!loaded && error) return <ErrorState message={error} onRetry={() => void retry()} />
  if (!loaded) return <ListSkeleton />

  function toggleMenu(m: string) {
    setSubmitted(false)
    setMenus((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]))
  }

  return (
    <div className="p-4">
      <h1 className="px-1 text-xl font-bold font-display">🎉 홈파티 모드</h1>
      <p className="mt-1 px-1 text-sm text-muted">인원·메뉴·예산으로 와인 코스를 짜드려요</p>

      <section className="mt-4 rounded-2xl bg-surface p-4 shadow-sm">
        <h2 className="text-base font-bold text-ink">몇 명이서 마셔요?</h2>
        <div className="mt-2 flex items-center gap-4">
          <button
            type="button"
            onClick={() => {
              setPeople(Math.max(2, people - 1))
              setSubmitted(false)
            }}
            className="h-10 w-10 rounded-full bg-surface-2 text-lg font-bold"
            aria-label="인원 줄이기"
          >
            −
          </button>
          <span className="w-14 text-center text-xl font-bold">{people}명</span>
          <button
            type="button"
            onClick={() => {
              setPeople(Math.min(12, people + 1))
              setSubmitted(false)
            }}
            className="h-10 w-10 rounded-full bg-surface-2 text-lg font-bold"
            aria-label="인원 늘리기"
          >
            +
          </button>
        </div>
      </section>

      <section className="mt-3 rounded-2xl bg-surface p-4 shadow-sm">
        <h2 className="text-base font-bold text-ink">메뉴 (복수 선택)</h2>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {foodOptions.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => toggleMenu(f)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium ${
                menus.includes(f) ? 'bg-wine-600 text-white' : 'bg-surface-2 text-muted'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </section>

      <section className="mt-3 rounded-2xl bg-surface p-4 shadow-sm">
        <h2 className="text-base font-bold text-ink">총 예산</h2>
        <div className="mt-2 grid grid-cols-4 gap-1.5">
          {BUDGETS.map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => {
                setBudget(b)
                setSubmitted(false)
              }}
              className={`rounded-xl py-2 text-xs font-medium ${
                budget === b ? 'bg-wine-600 text-white' : 'bg-surface-2 text-muted'
              }`}
            >
              {b / 10000}만원
            </button>
          ))}
        </div>
      </section>

      <label className="mt-3 flex items-center gap-2 rounded-2xl bg-surface p-4 text-sm shadow-sm">
        <input
          type="checkbox"
          checked={withWelcome}
          onChange={(e) => {
            setWithWelcome(e.target.checked)
          }}
        />
        🍸 웰컴 칵테일 포함 (도착하자마자 한 잔씩)
      </label>

      <Button size="lg" full className="mt-4" onClick={() => setSubmitted(true)} disabled={menus.length === 0}>
        {menus.length === 0 ? '메뉴를 골라주세요' : '코스 추천받기'}
      </Button>

      {plan && !plan.ok && (
        <div className="mt-4 rounded-2xl bg-amber-50 p-4 text-sm text-amber-800">
          💸 {plan.message}
        </div>
      )}

      {plan?.ok && (
        <section className="mt-5">
          <div className="rounded-2xl bg-wine-950 p-4 text-white">
            <p className="text-sm">
              🍾 총 <b>{plan.totalBottles}병</b> · <b>{formatKrw(plan.totalPrice)}</b>
            </p>
            <p className="mt-1 text-xs text-wine-200">
              병당 5잔 기준, 1인당 약 <b>{plan.glassesPerPerson}잔</b>
            </p>
          </div>
          {welcome && (
            <div className="mt-3 rounded-2xl bg-sky-50 p-4">
              <p className="text-xs font-bold text-sky-700">0. 웰컴 칵테일</p>
              <Link to={`/cocktail/${welcome.cocktail.id}`} className="mt-1 block">
                <p className="font-semibold text-sky-900">{welcome.cocktail.name_ko}</p>
                <p className="mt-1 text-xs text-sky-800">
                  {people}잔 기준:{' '}
                  {welcome.ingredients
                    .map(
                      (i) =>
                        `${i.ingredient.name_ko} ${i.unit === 'filled' ? '잔 채우기' : `${i.amount}${i.unit === 'ml' ? 'ml' : i.unit}`}`,
                    )
                    .join(' · ')}
                </p>
              </Link>
            </div>
          )}
          <div className="mt-3 space-y-3">
            {plan.slots.map((s, i) => (
              <div key={`${s.wine.id}-${i}`}>
                <p className="px-1 pb-1 text-xs font-bold text-wine-600">
                  {i + 1}. {s.role}
                </p>
                <WineCard wine={s.wine} reason={s.reason} />
              </div>
            ))}
          </div>
          <p className="mt-3 text-center text-[11px] text-faint">
            시세는 참고용이며 매장별로 다를 수 있어요
          </p>
        </section>
      )}
    </div>
  )
}
