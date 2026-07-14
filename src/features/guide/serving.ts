export interface ServingGuide {
  type: 'red' | 'white' | 'sparkling' | 'dessert' | 'rose'
  temp: string // "16~18°C"
  fridge_tip: string // 실용 표현: "마시기 30분 전 냉장고에서 꺼내기" 식
  glass: string // 잔 이름
  glass_shape: string // 잔 모양 설명 한 줄 (일러스트 대신 텍스트+이모지)
  emoji: string
}

export const SERVING_GUIDES: ServingGuide[] = [
  {
    type: 'red',
    temp: '16~18°C',
    fridge_tip:
      '실온(24°C 기준)에 두었다면 마시기 15분 전 냉장고에 넣어 살짝만 식혀주세요.',
    glass: '보르도 · 부르고뉴 글라스',
    glass_shape: '🍷 볼이 넓고 입구가 살짝 좁아지는 튤립 모양이에요',
    emoji: '🍷',
  },
  {
    type: 'white',
    temp: '8~12°C',
    fridge_tip: '냉장고(4°C 기준)에서 마시기 1~2시간 전에 미리 꺼내 살짝 데워주세요.',
    glass: '화이트 와인 글라스',
    glass_shape: '🥂 레드 잔보다 볼이 좁고 아담한 U자 모양이에요',
    emoji: '🥂',
  },
  {
    type: 'sparkling',
    temp: '6~8°C',
    fridge_tip: '냉장고(4°C 기준)에 최소 3시간, 급할 땐 얼음물에 20분 담가주세요.',
    glass: '플루트 글라스',
    glass_shape: '🥂 길고 좁은 원통형이라 기포가 오래 살아있어요',
    emoji: '🍾',
  },
  {
    type: 'dessert',
    temp: '10~14°C',
    fridge_tip: '냉장고(4°C 기준)에서 마시기 30분 전에 꺼내 살짝 온도를 올려주세요.',
    glass: '작은 디저트 와인 글라스',
    glass_shape: '🍯 일반 잔보다 작은 사이즈로, 진한 단맛을 조금씩 즐겨요',
    emoji: '🍯',
  },
  {
    type: 'rose',
    temp: '8~10°C',
    fridge_tip: '냉장고(4°C 기준)에서 마시기 1시간 전에 꺼내 살짝 서늘하게 즐겨주세요.',
    glass: '로제 와인 글라스',
    glass_shape: '🌸 화이트 잔과 비슷하지만 볼이 조금 더 둥근 모양이에요',
    emoji: '🌸',
  },
]
