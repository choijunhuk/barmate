import { Link } from 'react-router-dom'
import type { Cocktail } from '../../types'
import type { CocktailMatch } from '../../lib/canMake'
import { formatKrw } from '../../components/ui/WineCard'
import BeverageImage from '../../components/ui/BeverageImage'

export const TECHNIQUE_ICON: Record<Cocktail['technique'], string> = {
  build: '🥤',
  shake: '🍸',
  stir: '🥄',
  blend: '🌀',
  muddle: '🌿',
  layer: '🥄',
}

export const TECHNIQUE_LABEL: Record<Cocktail['technique'], string> = {
  build: '빌드',
  shake: '셰이크',
  stir: '스터',
  blend: '블렌드',
  muddle: '머들',
  layer: '레이어',
}

// match 없이 카탈로그 카드로도, match와 함께 "만들 수 있음" 카드로도 사용
export default function CocktailCard({
  cocktail,
  match,
}: {
  cocktail?: Cocktail
  match?: CocktailMatch
}) {
  const c = cocktail ?? match!.cocktail
  return (
    <Link
      to={`/cocktail/${c.id}`}
      className="block rounded-2xl border border-line bg-surface p-4 shadow-sm transition active:scale-[0.99]"
    >
      <div className="flex items-start gap-3">
        <BeverageImage
          id={c.id}
          kind="cocktail"
          category="cocktail"
          name={c.name_ko}
          abv={c.abv_estimate}
          imageUrl={c.image_url}
          className="h-14 w-14 shrink-0"
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] text-muted">
              {TECHNIQUE_ICON[c.technique]} {TECHNIQUE_LABEL[c.technique]}
            </span>
            <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] text-muted">
              난이도 {'★'.repeat(c.difficulty)}
            </span>
            {match?.status === 'ready' && (
              <span className="rounded-full bg-green-50 px-2 py-0.5 text-[11px] font-bold text-green-700">
                ✅ 바로 가능
              </span>
            )}
            {match?.status === 'emergency' && (
              <span className="rounded-full bg-orange-50 px-2 py-0.5 text-[11px] font-bold text-orange-600">
                🆘 비상 버전
              </span>
            )}
          </div>
          <h3 className="mt-1.5 truncate font-semibold">{c.name_ko}</h3>
          <p className="truncate text-xs text-faint">
            {[c.name_en !== c.name_ko && c.name_en, `도수 약 ${c.abv_estimate}%`].filter(Boolean).join(' · ')}
          </p>
        </div>
      </div>
      <p className="mt-2 line-clamp-2 text-sm text-muted">{c.description_ko}</p>

      {match && match.substitutionsUsed.length > 0 && (
        <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
          🔄 {match.substitutionsUsed
            .map((s) => `${s.forIngredient.name_ko} → ${s.useIngredient.name_ko}(${s.note_ko})`)
            .join(', ')}
        </p>
      )}
      {match?.status === 'one_more' && match.missing[0] && (
        <p className="mt-2 rounded-lg bg-wine-50 px-3 py-2 text-xs text-wine-800">
          🛒 <b>{match.missing[0].ingredient.name_ko}</b>만 사면 가능
          {match.missing[0].lowestPrice !== null &&
            ` (약 ${formatKrw(match.missing[0].lowestPrice)})`}
        </p>
      )}
    </Link>
  )
}
