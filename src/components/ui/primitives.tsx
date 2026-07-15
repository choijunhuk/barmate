import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'

// ── Button ──
type Variant = 'primary' | 'secondary' | 'ghost' | 'gold'
type Size = 'sm' | 'md' | 'lg'

const VARIANT: Record<Variant, string> = {
  primary: 'bg-wine-700 text-white hover:bg-wine-600 active:scale-[0.98]',
  secondary: 'border border-wine-300 text-wine-700 hover:bg-wine-50 active:scale-[0.98]',
  gold: 'bg-copper-600 text-white hover:bg-copper-700 active:scale-[0.98]',
  ghost: 'text-muted hover:text-ink hover:bg-surface-2',
}
const SIZE: Record<Size, string> = {
  sm: 'px-3 py-1.5 text-xs rounded-lg',
  md: 'px-4 py-2.5 text-sm rounded-xl',
  lg: 'px-5 py-3.5 text-base rounded-2xl',
}

export function Button({
  variant = 'primary',
  size = 'md',
  full,
  className = '',
  children,
  ...rest
}: {
  variant?: Variant
  size?: Size
  full?: boolean
  children: ReactNode
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-1.5 font-semibold transition disabled:opacity-40 ${VARIANT[variant]} ${SIZE[size]} ${full ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {children}
    </button>
  )
}

// ── Badge ──
export function Badge({
  children,
  tone = 'neutral',
  className = '',
}: {
  children: ReactNode
  tone?: 'neutral' | 'wine' | 'gold' | 'good' | 'warn'
  className?: string
}) {
  const tones = {
    neutral: 'bg-surface-2 text-muted',
    wine: 'bg-wine-50 text-wine-800',
    gold: 'bg-copper-100 text-copper-800',
    good: 'bg-green-50 text-green-700',
    warn: 'bg-amber-50 text-amber-800',
  }
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  )
}

// ── 숫자 카운트업 (가격 변동 등). reduced-motion이면 즉시 최종값 ──
export function useCountUp(target: number, durationMs = 600): number {
  const [value, setValue] = useState(target)
  const fromRef = useRef(target)
  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const from = fromRef.current
    fromRef.current = target
    if (reduce || from === target) {
      setValue(target)
      return
    }
    let raf = 0
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs)
      const eased = 1 - (1 - t) ** 3
      setValue(Math.round(from + (target - from) * eased))
      if (t < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, durationMs])
  return value
}
