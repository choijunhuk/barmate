import { useEffect, useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { compatibility, decodeProfile, midpointTaste } from '../../lib/share'
import { recommend } from '../../lib/recommend'
import WineCard from '../../components/ui/WineCard'
import { ErrorState, Loading } from '../../components/ui/states'
import { useProfileStore } from '../../stores/useProfileStore'
import { useWineStore } from '../../stores/useWineStore'

// 취향 공유 링크 — 비로그인 열람 가능, 개인 데이터(다이어리 등)는 코드에 없음
export default function SharePage() {
  const { code } = useParams<{ code: string }>()
  const { wines, loaded, load } = useWineStore()
  const { profile, load: loadProfile } = useProfileStore()

  useEffect(() => {
    void load()
    void loadProfile()
  }, [load, loadProfile])

  const friendTaste = useMemo(() => (code ? decodeProfile(code) : null), [code])

  const match = useMemo(() => {
    if (!friendTaste || !profile?.onboarding_completed) return null
    return {
      percent: compatibility(profile, friendTaste),
      both: recommend(midpointTaste(profile, friendTaste), wines, { count: 3 }),
    }
  }, [friendTaste, profile, wines])

  if (!loaded) return <Loading />
  if (!friendTaste)
    return <ErrorState message="유효하지 않은 공유 링크예요" />

  const bars = [
    { label: '단맛', value: friendTaste.taste_sweetness },
    { label: '산미', value: friendTaste.taste_acidity },
    { label: '바디', value: friendTaste.taste_body },
    { label: '모험심', value: friendTaste.taste_adventure },
  ]

  return (
    <div className="p-4">
      <div className="rounded-3xl bg-gradient-to-b from-wine-50 to-white p-5 text-center">
        <span className="text-3xl">🍷</span>
        <h1 className="mt-2 text-lg font-bold">친구의 와인 취향</h1>
        <div className="mx-auto mt-4 max-w-xs space-y-2 text-left">
          {bars.map((b) => (
            <div key={b.label} className="flex items-center gap-2 text-xs">
              <span className="w-10 shrink-0 text-gray-400">{b.label}</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-gray-100">
                <div
                  className="h-full rounded-full bg-wine-400"
                  style={{ width: `${b.value * 20}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {match ? (
        <>
          <div className="mt-4 rounded-3xl bg-wine-950 p-6 text-center text-white">
            <p className="text-sm text-wine-200">우리의 와인 궁합</p>
            <p className="mt-1 text-4xl font-black">{match.percent}%</p>
            <p className="mt-1 text-xs text-wine-300">
              {match.percent >= 80
                ? '환상의 와인 메이트! 🥂'
                : match.percent >= 50
                  ? '꽤 잘 맞아요. 같이 마셔봐요 🍷'
                  : '취향이 달라서 오히려 재밌겠는데요? 😄'}
            </p>
          </div>
          <section className="mt-5">
            <h2 className="px-1 text-sm font-bold text-gray-700">🤝 둘 다 좋아할 와인</h2>
            <div className="mt-2 space-y-3">
              {match.both.map((w) => (
                <WineCard key={w.id} wine={w} />
              ))}
            </div>
          </section>
        </>
      ) : (
        <Link
          to="/onboarding"
          className="mt-4 block rounded-3xl bg-wine-600 p-5 text-center text-white"
        >
          <p className="font-bold">내 취향과 궁합을 보려면?</p>
          <p className="mt-1 text-sm text-wine-100">30초 취향 테스트 하러 가기 →</p>
        </Link>
      )}
    </div>
  )
}
