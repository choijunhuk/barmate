import type { PriceRecord, ServeStyle, Spirit, SpiritCategory } from '../types'

// 스피릿 도메인 로직: 마시는 법 추천, 하이볼 빌더, 시세 지표, 월 단위 오픈 타이머

export const SPIRIT_CATEGORY_LABEL: Record<SpiritCategory, string> = {
  whisky: '위스키',
  gin: '진',
  rum: '럼',
  vodka: '보드카',
  tequila: '데킬라',
  liqueur: '리큐르',
  brandy: '브랜디',
  soju_premium: '소주',
  traditional: '전통주',
  other: '기타',
}

export const SERVE_LABEL: Record<ServeStyle, string> = {
  neat: '니트',
  rocks: '온더락',
  highball: '하이볼',
  cocktail: '칵테일 베이스',
}

// "이 병 어떻게 마실까" — recommended_serve 기반 + 이유
export function serveSuggestions(spirit: Spirit): { style: ServeStyle; reason: string }[] {
  const reasons: Record<ServeStyle, string> = {
    neat:
      (spirit.peat_level ?? 0) >= 3
        ? '피트 향을 온전히 느끼려면 아무것도 섞지 않는 게 최고예요'
        : '향이 풍부한 병이라 그대로 마셔야 제 맛이에요',
    rocks:
      spirit.abv >= 43
        ? '도수가 있는 편이라 얼음이 녹으며 부드럽게 열려요'
        : '차갑게 마시면 단맛과 목넘김이 살아나요',
    highball:
      (spirit.sweetness ?? 0) >= 3
        ? '달콤한 향이 탄산과 만나면 청량하게 확 살아나요'
        : '깔끔한 스타일이라 탄산에 타면 데일리로 딱이에요',
    cocktail: '개성이 뚜렷해 칵테일 베이스로 진가를 발휘해요',
  }
  return spirit.recommended_serve.map((style) => ({ style, reason: reasons[style] }))
}

// 하이볼 빌더 — 믹서 × 비율 × 가니시 룰
export interface HighballRecipe {
  mixer: string
  ratio: string // "1:4" (위스키:믹서)
  garnish: string
  note: string
}

export function highballRecipes(spirit: Spirit): HighballRecipe[] {
  const recipes: HighballRecipe[] = []
  if ((spirit.peat_level ?? 0) >= 3) {
    recipes.push({
      mixer: '탄산수',
      ratio: '1:3',
      garnish: '레몬 필',
      note: '피트 향이 살아있는 어른의 하이볼. 믹서는 무맛 탄산수로.',
    })
  } else if (spirit.category === 'whisky' && spirit.subcategory === 'bourbon') {
    recipes.push(
      {
        mixer: '진저에일',
        ratio: '1:4',
        garnish: '레몬 웨지',
        note: '버번의 바닐라 단맛과 진저의 알싸함이 찰떡 (버번진저)',
      },
      { mixer: '콜라', ratio: '1:4', garnish: '라임 웨지', note: '클래식한 잭콕 스타일' },
    )
  } else if (spirit.category === 'whisky') {
    recipes.push(
      {
        mixer: '탄산수',
        ratio: '1:4',
        garnish: '레몬 필',
        note: '일본식 정통 하이볼 비율. 얼음 가득, 젓기는 한 번만.',
      },
      { mixer: '진저에일', ratio: '1:4', garnish: '레몬 웨지', note: '달콤하게 마시고 싶은 날' },
    )
  } else if (spirit.category === 'gin') {
    recipes.push({
      mixer: '토닉워터',
      ratio: '1:4',
      garnish: '라임 웨지',
      note: '사실상 진토닉 — 라임을 꼭 짜 넣으세요',
    })
  } else if (spirit.category === 'rum') {
    recipes.push({
      mixer: '진저비어',
      ratio: '1:4',
      garnish: '라임 웨지',
      note: '스파이시한 럼과 진저비어의 조합',
    })
  } else {
    recipes.push({ mixer: '탄산수', ratio: '1:4', garnish: '레몬 필', note: '가볍고 깔끔하게' })
  }
  return recipes
}

// "지금이 살 때인가" — 최신 최저가 vs 6개월 평균 대비 %
export interface BuyIndicator {
  currentLowest: number
  sixMonthAvg: number
  diffPct: number // 음수 = 평균보다 쌈
  verdict: 'good_time' | 'normal' | 'expensive'
}

export function buyIndicator(records: PriceRecord[], today: Date): BuyIndicator | null {
  if (records.length === 0) return null
  const sixMonthsAgo = new Date(today)
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6)
  const recent = records.filter((r) => new Date(r.recorded_at) >= sixMonthsAgo)
  if (recent.length === 0) return null

  const sixMonthAvg = recent.reduce((s, r) => s + r.price_krw, 0) / recent.length
  const latestDate = recent.reduce((max, r) => (r.recorded_at > max ? r.recorded_at : max), '')
  // 최신 날짜 기준 30일 내 최저가를 "현재가"로
  const cutoff = new Date(latestDate)
  cutoff.setDate(cutoff.getDate() - 30)
  const currentWindow = recent.filter((r) => new Date(r.recorded_at) >= cutoff)
  const currentLowest = Math.min(...currentWindow.map((r) => r.price_krw))

  const diffPct = Math.round(((currentLowest - sixMonthAvg) / sixMonthAvg) * 100)
  return {
    currentLowest,
    sixMonthAvg: Math.round(sixMonthAvg),
    diffPct,
    verdict: diffPct <= -5 ? 'good_time' : diffPct >= 5 ? 'expensive' : 'normal',
  }
}

// 스피릿 오픈 타이머 — 와인(일)과 달리 월 단위
export function spiritMonthsLeft(
  openedAt: string | null,
  spirit: Spirit,
  today: Date,
): number | null {
  if (!openedAt || spirit.open_shelf_life_months == null) return null
  const opened = new Date(openedAt + 'T00:00:00')
  const deadline = new Date(opened)
  deadline.setMonth(deadline.getMonth() + spirit.open_shelf_life_months)
  const msLeft = deadline.getTime() - today.getTime()
  return Math.floor(msLeft / (30.44 * 86400000)) // 평균 월 길이 근사
}
