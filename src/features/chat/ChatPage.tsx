import { useMemo, useRef, useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { aiAvailable, aiErrorView, chatWine } from '../../lib/ai'
import AiKeyRequired from '../../components/ui/AiKeyRequired'
import { ErrorState } from '../../components/ui/states'
import WineCard from '../../components/ui/WineCard'
import CocktailCard from '../cocktail/CocktailCard'
import { useWineStore } from '../../stores/useWineStore'
import { useBarStore } from '../../stores/useBarStore'

interface Message {
  role: 'user' | 'assistant'
  text: string
  wineIds?: { wine_id?: string; cocktail_id?: string; reason: string }[]
  settingsLink?: boolean
}

const EXAMPLES = [
  '비 오는데 파스타랑 마실 만한 3만원 이하 와인',
  '와인 처음인데 달달한 걸로 추천해줘',
  '기념일에 마실 5만원대 스파클링',
]

export default function ChatPage() {
  const { wines, load, loaded, error, retry } = useWineStore()
  const bar = useBarStore()
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  // 홈바 로드 실패는 챗을 막지 않는다 — 칵테일 후보만 빠진다 (빈 홈바 → 만들 수 있는 칵테일 0개)
  const barFailed = !bar.loaded && !!bar.error
  const dataReady = loaded && (bar.loaded || barFailed)

  useEffect(() => {
    void load()
    void bar.load()
  }, [load, bar])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const wineById = useMemo(() => new Map(wines.map((w) => [w.id, w])), [wines])

  if (!aiAvailable()) {
    return (
      <div className="p-6">
        <h1 className="text-xl font-bold font-display">💬 AI 소믈리에</h1>
        <div className="mt-4">
          <AiKeyRequired
            title="AI 소믈리에"
            description="AI 키를 등록하면 상황에 맞는 와인·칵테일을 추천받을 수 있어요"
          />
        </div>
        <p className="mt-4 px-1 text-sm text-muted">
          키 없이도 <Link to="/recommend" className="font-medium text-wine-600 underline">취향 추천</Link>과{' '}
          <Link to="/pairing" className="font-medium text-wine-600 underline">페어링 검색</Link>을 이용해보세요.
        </p>
      </div>
    )
  }

  if (!loaded && error) return <ErrorState message={error} onRetry={() => void retry()} />

  async function send(text: string) {
    const message = text.trim()
    if (!message || busy || !dataReady) return
    setInput('')
    setMessages((m) => [...m, { role: 'user', text: message }])
    setBusy(true)
    try {
      const r = await chatWine(message, { wines, canMake: bar.canMakeContext() })
      setMessages((m) => [
        ...m,
        { role: 'assistant', text: r.reply, wineIds: r.recommendations },
      ])
    } catch (e) {
      const view = aiErrorView(e, '답변 생성에 실패했어요. 다시 물어봐 주세요 🙏')
      setMessages((m) => [
        ...m,
        { role: 'assistant', text: view.message, settingsLink: view.showSettingsLink },
      ])
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-[calc(100svh-5rem)] flex-col p-4">
      <h1 className="px-1 text-xl font-bold font-display">💬 AI 소믈리에</h1>
      <p className="mt-1 px-1 text-xs text-faint">
        등록된 와인·칵테일 중에서만 추천해요
      </p>

      <div className="mt-4 flex-1 space-y-3">
        {messages.length === 0 && (
          <div className="space-y-2">
            {EXAMPLES.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => send(ex)}
                disabled={!dataReady}
                className="block w-full rounded-2xl bg-wine-50 px-4 py-3 text-left text-sm text-wine-800 disabled:opacity-40"
              >
                "{ex}"
              </button>
            ))}
          </div>
        )}

        {messages.map((m, i) => (
          <div key={i}>
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${
                m.role === 'user'
                  ? 'ml-auto bg-wine-600 text-white'
                  : 'bg-surface-2 text-ink'
              }`}
            >
              {m.text}
              {m.settingsLink && (
                <Link to="/settings/ai" className="mt-2 block font-medium text-wine-600 underline">
                  AI 키 설정 열기
                </Link>
              )}
            </div>
            {m.wineIds && m.wineIds.length > 0 && (
              <div className="mt-2 space-y-2">
                {m.wineIds.map((r, ri) => {
                  if (r.wine_id) {
                    const wine = wineById.get(r.wine_id)
                    return wine ? <WineCard key={ri} wine={wine} reason={r.reason} /> : null
                  }
                  if (r.cocktail_id) {
                    const cocktail = bar.cocktails.find((c) => c.id === r.cocktail_id)
                    return cocktail ? <CocktailCard key={ri} cocktail={cocktail} /> : null
                  }
                  return null
                })}
              </div>
            )}
          </div>
        ))}
        {busy && <p className="text-sm text-faint">🍷 고르는 중…</p>}
        <div ref={bottomRef} />
      </div>

      {!dataReady && <p className="mt-4 px-1 text-xs text-faint">불러오는 중…</p>}
      {barFailed && loaded && (
        <p className="mt-4 flex items-center gap-2 px-1 text-xs text-muted">
          홈바 정보를 불러오지 못해 칵테일 추천은 빠져요
          <button
            type="button"
            onClick={() => void bar.retry()}
            className="rounded-full border border-line px-2.5 py-1 font-medium text-wine-700"
          >
            홈바 다시 불러오기
          </button>
        </p>
      )}

      <form
        className="sticky bottom-20 mt-2 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          void send(input)
        }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="상황을 말해주세요 (음식·기분·예산)"
          className="flex-1 rounded-2xl border border-line bg-surface px-4 py-3 text-sm outline-none focus:border-wine-400"
        />
        <button
          type="submit"
          disabled={busy || !dataReady || !input.trim()}
          aria-label="보내기"
          className="rounded-2xl bg-wine-600 px-4 font-bold text-white disabled:opacity-40"
        >
          ↑
        </button>
      </form>
    </div>
  )
}
