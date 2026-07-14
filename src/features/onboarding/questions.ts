// 취향 테스트 6문항 — 비주얼 카드 선택형.
// 답변 → UserProfile 매핑은 buildProfile()에서 수행.

export interface Option {
  emoji: string
  label: string
  desc: string
  value: number
}

export interface Question {
  id: 'sweetness' | 'acidity' | 'body' | 'coffee' | 'adventure' | 'budget'
  title: string
  subtitle: string
  options: Option[]
}

export const QUESTIONS: Question[] = [
  {
    id: 'sweetness',
    title: '단 음료, 어때요?',
    subtitle: '와인의 단맛 선호를 알려줘요',
    options: [
      { emoji: '🍋', label: '달면 별로', desc: '드라이하고 깔끔한 게 좋아요', value: 1 },
      { emoji: '🍊', label: '아주 살짝', desc: '은은한 단맛 정도', value: 2 },
      { emoji: '🍑', label: '적당히 달게', desc: '단맛 있는 게 편해요', value: 3 },
      { emoji: '🍯', label: '달수록 좋아', desc: '디저트처럼 달콤하게', value: 5 },
    ],
  },
  {
    id: 'acidity',
    title: '새콤한 맛은요?',
    subtitle: '산미(상큼함) 선호도',
    options: [
      { emoji: '😖', label: '신 건 싫어', desc: '부드러운 맛이 좋아요', value: 1 },
      { emoji: '🙂', label: '약간은 OK', desc: '살짝 상큼한 정도', value: 2 },
      { emoji: '😋', label: '상큼 좋아', desc: '과일 같은 새콤함 환영', value: 4 },
      { emoji: '🤩', label: '톡 쏘게!', desc: '입안이 쨍한 산미 최고', value: 5 },
    ],
  },
  {
    id: 'body',
    title: '음료의 무게감은?',
    subtitle: '바디감 — 입안에서 느껴지는 묵직함',
    options: [
      { emoji: '🫧', label: '가볍게', desc: '물처럼 산뜻하게 넘어가는', value: 1 },
      { emoji: '🥛', label: '중간', desc: '우유 정도의 질감', value: 3 },
      { emoji: '🍫', label: '묵직하게', desc: '진하고 풍부한 느낌', value: 5 },
    ],
  },
  {
    id: 'coffee',
    title: '평소 커피는 뭘로?',
    subtitle: '커피 취향으로 와인 취향을 추측해요',
    options: [
      { emoji: '☕', label: '아메리카노', desc: '쓴맛도 그대로 즐겨요', value: 1 },
      { emoji: '🥛', label: '라떼', desc: '부드러운 게 좋아요', value: 2 },
      { emoji: '🍮', label: '바닐라라떼', desc: '달달한 커피가 최고', value: 4 },
      { emoji: '🍫', label: '핫초코/안 마심', desc: '커피보단 달콤한 음료', value: 5 },
    ],
  },
  {
    id: 'adventure',
    title: '새로운 시도, 즐기나요?',
    subtitle: '모험 성향 — 추천에 낯선 와인을 섞을지 결정해요',
    options: [
      { emoji: '🏠', label: '늘 먹던 걸로', desc: '검증된 것만 안전하게', value: 1 },
      { emoji: '🚶', label: '가끔은 새로', desc: '리뷰 좋으면 시도해요', value: 3 },
      { emoji: '🧗', label: '늘 새로운 거', desc: '처음 보는 와인에 끌려요', value: 5 },
    ],
  },
  {
    id: 'budget',
    title: '한 병에 얼마까지?',
    subtitle: '평소 와인 예산 (나중에 변경 가능)',
    options: [
      // 값은 각 예산 밴드의 대표값 (추천 탭 매칭 기준: [1~2만) [2~4만) [4~10만) [10만~)
      { emoji: '💰', label: '1만원대', desc: '가성비가 최우선', value: 15000 },
      { emoji: '💰💰', label: '2~3만원', desc: '무난한 데일리 와인', value: 30000 },
      { emoji: '💰💰💰', label: '5만원대', desc: '주말엔 좀 더 좋은 걸로', value: 55000 },
      { emoji: '💎', label: '10만원+', desc: '특별한 날엔 아낌없이', value: 150000 },
    ],
  },
]

export type Answers = Record<Question['id'], number>

// 커피 문항은 단맛 간접 추론 → 직접 답변과 7:3 블렌딩
export function buildProfile(answers: Answers) {
  const sweetness = Math.round(answers.sweetness * 0.7 + answers.coffee * 0.3)
  return {
    user_id: '',
    taste_sweetness: Math.min(5, Math.max(1, sweetness)),
    taste_acidity: answers.acidity,
    taste_body: answers.body,
    taste_adventure: answers.adventure,
    budget_default: answers.budget,
    onboarding_completed: true,
  }
}
