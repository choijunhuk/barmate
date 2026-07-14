import type { WineType } from '../types'

// 계절·시간대 기반 무드 추천 룰. 날씨 API 없이 월/시간만으로 결정 (결정적 → 테스트 가능).
export interface MoodRecommendation {
  title: string
  subtitle: string
  types: WineType[]
  emoji: string
  barNote: string // BarMate: 스피릿/칵테일 제안 한 줄
}

export function getMoodRecommendation(date: Date): MoodRecommendation {
  const month = date.getMonth() + 1
  const hour = date.getHours()
  const evening = hour >= 17

  if (month >= 6 && month <= 8) {
    return evening
      ? {
          title: '무더운 여름 저녁',
      barNote: '하이볼이나 진토닉도 최고의 계절이에요',
          subtitle: '차갑게 칠링한 화이트나 스파클링 어때요?',
          types: ['white', 'sparkling'],
          emoji: '🧊',
        }
      : {
          title: '한여름 낮',
      barNote: '낮엔 도수 낮은 아페롤 스프리츠 어때요',
          subtitle: '낮술엔 가벼운 로제나 버블이 딱',
          types: ['rose', 'sparkling'],
          emoji: '☀️',
        }
  }
  if (month >= 12 || month <= 2) {
    return {
      title: '쌀쌀한 겨울',
      barNote: '온더락 위스키나 올드패션드가 어울려요',
      subtitle: '몸을 데워줄 풀바디 레드의 계절이에요',
      types: ['red', 'dessert'],
      emoji: '🔥',
    }
  }
  if (month >= 3 && month <= 5) {
    return {
      title: '꽃 피는 봄',
      barNote: '상큼한 김렛이나 모히토도 좋아요',
      subtitle: '피크닉엔 로제, 산뜻한 화이트도 좋아요',
      types: ['rose', 'white'],
      emoji: '🌸',
    }
  }
  return {
    title: '선선한 가을',
      barNote: '셰리 캐스크 위스키 니트 한 잔 어때요',
    subtitle: '미디엄 바디 레드가 어울리는 계절',
    types: ['red'],
    emoji: '🍂',
  }
}
