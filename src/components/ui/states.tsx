// 로딩/스켈레톤/빈/에러 — 브랜드 일러스트 (병 실루엣 라인워크, P2 AI 일러스트와 톤 통일)

// 와인잔이 차오르는 스피너 (prefers-reduced-motion 존중 — index.css에서 애니 정지)
export function WineGlassSpinner({ size = 44 }: { size?: number }) {
  const clip = 'wm-glass-clip'
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" role="img" aria-label="불러오는 중">
      <defs>
        <clipPath id={clip}>
          <path d="M14 6h20l-2 13a8 8 0 0 1-16 0L14 6Z" />
        </clipPath>
      </defs>
      <g style={{ transformOrigin: '24px 40px', animation: 'sway 2.4s ease-in-out infinite' }}>
        {/* 잔 */}
        <path
          d="M14 6h20l-2 13a8 8 0 0 1-16 0L14 6Z M24 27v12 M17 40h14"
          fill="none"
          stroke="var(--color-wine-600)"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* 차오르는 액체 */}
        <g clipPath={`url(#${clip})`}>
          <rect
            x="12"
            y="6"
            width="24"
            height="18"
            fill="var(--color-wine-500)"
            style={{ transformOrigin: '24px 24px', animation: 'pour 1.8s var(--ease-pour) infinite' }}
          />
        </g>
      </g>
    </svg>
  )
}

export function Loading({ label = '불러오는 중…' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-muted">
      <WineGlassSpinner />
      <p className="text-sm">{label}</p>
    </div>
  )
}

// 레이아웃 시프트 0을 위한 스켈레톤 블록
export function Skeleton({ className = '' }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-lg bg-line ${className}`}
      style={{ animationDuration: '1.4s' }}
    />
  )
}

// 카드 리스트 스켈레톤 (와인/스피릿/칵테일 카드 자리)
export function CardSkeleton() {
  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-1/3" />
        </div>
        <Skeleton className="h-5 w-14" />
      </div>
      <Skeleton className="mt-3 h-3 w-full" />
    </div>
  )
}

export function ListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-3 p-4">
      {Array.from({ length: count }, (_, i) => (
        <CardSkeleton key={i} />
      ))}
    </div>
  )
}

// 상세 페이지 히어로 스켈레톤 — 중앙 스피너 대신 레이아웃 모양 유지(점프 제거)
export function DetailSkeleton() {
  return (
    <div className="p-4">
      <div className="rounded-3xl bg-surface-2 p-5">
        <div className="flex gap-4">
          <Skeleton className="h-24 w-24 shrink-0 rounded-2xl" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-5 w-16" />
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-4 w-1/3" />
          </div>
        </div>
        <Skeleton className="mt-4 h-3 w-full" />
        <Skeleton className="mt-2 h-3 w-5/6" />
      </div>
      <ListSkeleton count={2} />
    </div>
  )
}

// 통일된 병 실루엣 라인워크 (빈/에러 공용)
function BottleMark({ tone = 'var(--color-faint)' }: { tone?: string }) {
  return (
    <svg width="72" height="72" viewBox="0 0 72 72" fill="none" aria-hidden="true">
      <path
        d="M31 8h10v10c0 3 5 6 5 13v28a5 5 0 0 1-5 5H31a5 5 0 0 1-5-5V31c0-7 5-10 5-13V8Z"
        stroke={tone}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M30 40h12" stroke={tone} strokeWidth="2" strokeLinecap="round" />
      <circle cx="36" cy="52" r="3.5" fill="var(--color-glow)" stroke={tone} strokeWidth="1.5" />
    </svg>
  )
}

export function Empty({ title, hint, emoji }: { title: string; hint?: string; emoji?: string }) {
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-center">
      {emoji ? <span className="text-4xl">{emoji}</span> : <BottleMark />}
      <p className="font-medium text-ink">{title}</p>
      {hint && <p className="max-w-xs text-sm text-muted">{hint}</p>}
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-center">
      <BottleMark tone="var(--color-wine-500)" />
      <p className="text-sm text-muted">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded-full bg-wine-700 px-4 py-2 text-sm font-medium text-white"
        >
          다시 시도
        </button>
      )}
    </div>
  )
}
