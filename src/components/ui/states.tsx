// 로딩/에러/빈 상태 공용 컴포넌트

export function Loading({ label = '불러오는 중…' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center gap-2 py-16 text-gray-400">
      <span className="animate-pulse text-3xl">🍷</span>
      <p className="text-sm">{label}</p>
    </div>
  )
}

export function Empty({ emoji = '🫗', title, hint }: { emoji?: string; title: string; hint?: string }) {
  return (
    <div className="flex flex-col items-center gap-2 py-16 text-center">
      <span className="text-4xl">{emoji}</span>
      <p className="font-medium text-gray-600">{title}</p>
      {hint && <p className="text-sm text-gray-400">{hint}</p>}
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-center">
      <span className="text-4xl">😵</span>
      <p className="text-sm text-gray-600">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded-full bg-wine-600 px-4 py-2 text-sm font-medium text-white"
        >
          다시 시도
        </button>
      )}
    </div>
  )
}
