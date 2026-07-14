import { useEffect, useMemo, useState } from 'react'
import { RECIPIENT_CONFIG, recommendGift, type Recipient } from '../../lib/gift'
import WineCard from '../../components/ui/WineCard'
import { Empty, Loading } from '../../components/ui/states'
import { useWineStore } from '../../stores/useWineStore'

const RECIPIENT_EMOJI: Record<Recipient, string> = {
  boss: '👔',
  parents: '👨‍👩‍👧',
  friend: '🧑‍🤝‍🧑',
  partner: '💕',
}

const BUDGETS = [30000, 50000, 100000, 200000]

export default function GiftPage() {
  const { wines, loaded, load } = useWineStore()
  const [recipient, setRecipient] = useState<Recipient>('friend')
  const [budget, setBudget] = useState(50000)

  useEffect(() => {
    void load()
  }, [load])

  const picks = useMemo(
    () => recommendGift(wines, recipient, budget),
    [wines, recipient, budget],
  )
  const config = RECIPIENT_CONFIG[recipient]

  if (!loaded) return <Loading />

  return (
    <div className="p-4">
      <h1 className="px-1 text-xl font-bold">🎁 선물 고르기</h1>
      <p className="mt-1 px-1 text-sm text-gray-500">받는 분과 예산만 고르면 실패 없는 추천</p>

      <div className="mt-4 grid grid-cols-4 gap-2">
        {(Object.keys(RECIPIENT_CONFIG) as Recipient[]).map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setRecipient(r)}
            className={`flex flex-col items-center gap-1 rounded-2xl border-2 py-3 ${
              recipient === r ? 'border-wine-500 bg-wine-50' : 'border-gray-100 bg-white'
            }`}
          >
            <span className="text-2xl">{RECIPIENT_EMOJI[r]}</span>
            <span className="text-xs font-medium">{RECIPIENT_CONFIG[r].label}</span>
          </button>
        ))}
      </div>

      <div className="mt-3 grid grid-cols-4 gap-1.5">
        {BUDGETS.map((b) => (
          <button
            key={b}
            type="button"
            onClick={() => setBudget(b)}
            className={`rounded-xl py-2 text-xs font-medium ${
              budget === b ? 'bg-wine-600 text-white' : 'bg-gray-100 text-gray-500'
            }`}
          >
            {b / 10000}만원
          </button>
        ))}
      </div>

      <div className="mt-4 rounded-2xl bg-amber-50 p-3 text-xs text-amber-800">
        💡 {config.tip}
      </div>

      <div className="mt-4 space-y-3">
        {picks.length === 0 ? (
          <Empty title="이 조건엔 마땅한 선물이 없어요" hint="예산을 조금 올려보세요" />
        ) : (
          picks.map((w, i) => (
            <WineCard key={w.id} wine={w} reason={i === 0 ? '가장 안전한 첫 번째 추천' : undefined} />
          ))
        )}
      </div>
    </div>
  )
}
