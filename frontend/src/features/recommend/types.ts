import type { Situation } from '../../shared/types/preferences'

export type Season = 'SPRING_AUTUMN' | 'SUMMER' | 'WINTER'
export type StepCategory = 'TOP' | 'BOTTOM' | 'OUTER' | 'SHOES' | 'HAT'
export type Feedback = 'LIKE' | 'DISLIKE'

/** 조건 칩 (#28). 비우면 온보딩 기본값 */
export type RecommendConditions = {
  situation: Situation | null
  season: Season | null
  budget: number | null
}

export type RecommendItem = {
  clothesId: number
  name: string
  price: string
  imageUrl: string | null
  purchaseUrl: string | null
  score?: number
  available: boolean
}

/** RECOM-01 · 02 응답 (docs/api/rec-recommendation.md) */
export type RecommendationResponse = {
  recommendationId: number
  items: RecommendItem[]
  createdAt: string
}

export type CreateRecommendationRequest = {
  category: StepCategory
  situation?: Situation
  season?: Season
  budget?: number
  selectedItems?: number[]
}

export const SEASON_OPTIONS: { label: string; value: Season }[] = [
  { label: '봄 · 가을', value: 'SPRING_AUTUMN' },
  { label: '여름', value: 'SUMMER' },
  { label: '겨울', value: 'WINTER' },
]

export const BUDGET_OPTIONS: { label: string; value: number }[] = [
  { label: '3만 원 이하', value: 30000 },
  { label: '5만 원 이하', value: 50000 },
  { label: '10만 원 이하', value: 100000 },
  { label: '20만 원 이하', value: 200000 },
]

/** 단계 순서 (#26 #27). 상의 · 하의 필수, 나머지 건너뛰기 가능 (#45) */
export const STEPS: { category: StepCategory; label: string; required: boolean }[] = [
  { category: 'TOP', label: '상의', required: true },
  { category: 'BOTTOM', label: '하의', required: true },
  { category: 'OUTER', label: '아우터', required: false },
  { category: 'SHOES', label: '신발', required: false },
  { category: 'HAT', label: '모자', required: false },
]
