import type { SpiritCategory, WineType } from '../../types'
import { SPIRIT_CAT_COLOR, WINE_CAT_COLOR, COCKTAIL_COLOR } from './category'

// 절차적 병/잔 일러스트 — 오픈 이미지가 없는 술의 통일된 폴백(P2 tier-2).
// 외부 이미지 생성 API 없이 SVG 템플릿을 카테고리/색/도수로 변형 → 앱 아이덴티티.
// 결정적: 같은 id는 항상 같은 그림 (id 해시로 미세 변형).

type Kind = 'wine' | 'spirit' | 'cocktail'

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) / 4294967295 // 0~1
}

interface Props {
  id: string
  kind: Kind
  category: WineType | SpiritCategory | 'cocktail'
  label?: string // 라벨 이니셜(한 글자)
  abv?: number
  className?: string
}

function colorFor(kind: Kind, category: string): string {
  if (kind === 'wine') return WINE_CAT_COLOR[category as WineType] ?? '#9e2f3b'
  if (kind === 'spirit') return SPIRIT_CAT_COLOR[category as SpiritCategory] ?? '#b3781a'
  return COCKTAIL_COLOR
}

export default function BottleArt({ id, kind, category, label, abv, className }: Props) {
  const fill = colorFor(kind, category)
  const r = hash(id)
  const ink = 'var(--color-faint)'
  const initial = (label ?? '').trim().charAt(0)

  // 도수로 채움 높이 변형(높을수록 살짝 낮게 — 진한 술 느낌), id로 라벨 각도 미세 변형
  const fillLevel = abv ? Math.max(0.35, Math.min(0.85, 1 - abv / 60)) : 0.62
  const tilt = (r - 0.5) * 3

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden rounded-xl ${className ?? ''}`}
      style={{ background: `color-mix(in srgb, ${fill} 10%, var(--color-surface-2))` }}
      aria-hidden="true"
    >
      {kind === 'cocktail' ? (
        <CocktailGlass fill={fill} ink={ink} level={fillLevel} />
      ) : (
        <Bottle fill={fill} ink={ink} level={fillLevel} tilt={tilt} wide={kind === 'spirit'} />
      )}
      {initial && (
        <span
          className="font-display absolute text-[13px] font-semibold"
          style={{ color: fill, top: '54%' }}
        >
          {initial}
        </span>
      )}
    </div>
  )
}

function Bottle({
  fill,
  ink,
  level,
  tilt,
  wide,
}: {
  fill: string
  ink: string
  level: number
  tilt: number
  wide: boolean
}) {
  // 스피릿은 어깨가 넓고 낮은 병, 와인은 좁고 긴 병
  const neckW = wide ? 7 : 5
  const bodyW = wide ? 20 : 16
  const shoulderY = wide ? 22 : 26
  const cx = 24
  const bodyTop = shoulderY
  const bodyBottom = 56
  const liquidTop = bodyTop + (bodyBottom - bodyTop) * (1 - level)
  const clipId = `wm-b-${Math.round(level * 100)}-${wide ? 's' : 'w'}`
  const bodyPath = `M${cx - neckW / 2} 8 h${neckW} v6 c0 3 ${bodyW / 2 - neckW / 2} 4 ${bodyW / 2 - neckW / 2} ${shoulderY - 14} v${bodyBottom - shoulderY} a4 4 0 0 1 -4 4 h-${bodyW - 8} a4 4 0 0 1 -4 -4 v-${bodyBottom - shoulderY} c0 -${shoulderY - 14} ${bodyW / 2 - neckW / 2} -${shoulderY - 14} ${bodyW / 2 - neckW / 2} -${shoulderY - 14} z`
  return (
    <svg width="100%" height="100%" viewBox="0 0 48 64" style={{ transform: `rotate(${tilt}deg)` }}>
      <defs>
        <clipPath id={clipId}>
          <path d={bodyPath} />
        </clipPath>
      </defs>
      {/* 액체 */}
      <g clipPath={`url(#${clipId})`}>
        <rect x="8" y={liquidTop} width="32" height={bodyBottom + 4 - liquidTop} fill={fill} opacity="0.85" />
      </g>
      {/* 코르크 */}
      <rect x={cx - neckW / 2 - 0.5} y="5" width={neckW + 1} height="4" rx="1" fill={ink} opacity="0.5" />
      {/* 병 윤곽 */}
      <path d={bodyPath} fill="none" stroke={ink} strokeWidth="1.6" strokeLinejoin="round" />
      {/* 라벨 밴드 */}
      <rect
        x={cx - bodyW / 2 + 1}
        y="40"
        width={bodyW - 2}
        height="11"
        rx="1.5"
        fill="var(--color-surface)"
        stroke={ink}
        strokeWidth="1"
        opacity="0.92"
      />
    </svg>
  )
}

function CocktailGlass({ fill, ink, level }: { fill: string; ink: string; level: number }) {
  // 쿠페/마티니 잔 실루엣
  const clipId = `wm-g-${Math.round(level * 100)}`
  const bowl = 'M12 12 h24 l-11 15 v20 M17 47 h14 M25 27 v20'
  const liquid = 'M14 13 h20 l-9 12 z'
  return (
    <svg width="100%" height="100%" viewBox="0 0 48 60">
      <defs>
        <clipPath id={clipId}>
          <path d="M13 12 h22 l-11 15 z" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <path d={liquid} fill={fill} opacity="0.85" />
      </g>
      <path d={bowl} fill="none" stroke={ink} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="30" cy="10" r="2.2" fill={fill} opacity="0.9" stroke={ink} strokeWidth="0.8" />
    </svg>
  )
}
