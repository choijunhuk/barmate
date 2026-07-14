import type { Wine } from '../types'

// 선물 모드: "실패 없는" 안전 추천 — 유명 브랜드 + 입문자 친화 가중, 예산 최대 활용.
export type Recipient = 'boss' | 'parents' | 'friend' | 'partner'

// 한국에서 인지도 높은 브랜드 (id prefix 매칭)
const FAMOUS_PREFIXES = [
  'moet-chandon',
  'dom-perignon',
  'veuve-clicquot',
  'chateau-talbot',
  'montes-alpha',
  '1865',
  'penfolds',
  'cloudy-bay',
  'kim-crawford',
  'chandon',
  'villa-m',
  'yellow-tail',
  'casillero-del-diablo',
  'louis-jadot',
  'robert-mondavi',
]

export const RECIPIENT_CONFIG: Record<
  Recipient,
  { label: string; types: Wine['type'][]; tip: string }
> = {
  boss: {
    label: '상사',
    types: ['red', 'sparkling'],
    tip: '이름 있는 브랜드가 안전해요. 박스 포장 여부를 꼭 확인하세요.',
  },
  parents: {
    label: '부모님',
    types: ['red', 'dessert'],
    tip: '너무 드라이한 것보다 부드럽거나 달콤한 쪽이 호불호가 적어요.',
  },
  friend: {
    label: '친구',
    types: ['sparkling', 'white', 'rose'],
    tip: '같이 마실 거라면 안주와 페어링해서 고르면 센스 만점!',
  },
  partner: {
    label: '연인',
    types: ['rose', 'sparkling'],
    tip: '로제나 샴페인 + 디저트 조합이면 분위기 완성이에요.',
  },
}

export function isFamousBrand(wine: Wine): boolean {
  return FAMOUS_PREFIXES.some((p) => wine.id.startsWith(p))
}

export function recommendGift(wines: Wine[], recipient: Recipient, budget: number): Wine[] {
  const config = RECIPIENT_CONFIG[recipient]
  const pool = wines.filter((w) => w.avg_price_krw <= budget && config.types.includes(w.type))

  const score = (w: Wine) =>
    (isFamousBrand(w) ? 2 : 0) +
    (w.beginner_friendly ? 1 : 0) +
    // 예산에 가까울수록 좋음 (선물은 예산을 채우는 게 성의)
    (w.avg_price_krw / budget) * 1.5

  return [...pool].sort((a, b) => score(b) - score(a)).slice(0, 3)
}
