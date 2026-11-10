import type { Situation, StyleVector } from '../../shared/types/preferences'

export type Season = 'SPRING_AUTUMN' | 'SUMMER' | 'WINTER'
export type StepCategory = 'TOP' | 'BOTTOM' | 'OUTER'
/** ALL = 단벌 추천 (전 카테고리, selectedItems 없음) — spec/03 */
export type RecommendCategory = StepCategory | 'ALL'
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

/** 추천에 쓰인 내 프로필 스냅샷 (RECOM-01 context.profile). 완성 화면의 "추천 기준" 에 쓴다 */
export type RecommendProfile = {
  personalFit?: 'SLIM' | 'STANDARD' | 'OVER' | null
  styles?: StyleVector | null
}

/** RECOM-01 · 02 응답 (docs/api/rec-recommendation.md) */
export type RecommendationResponse = {
  recommendationId: number
  context?: { profile?: RecommendProfile | null } | null
  items: RecommendItem[]
  createdAt: string
}

export type CreateRecommendationRequest = {
  category: RecommendCategory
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
  { label: '3만 원 미만', value: 30000 },
  { label: '5만 원 미만', value: 50000 },
  { label: '10만 원 미만', value: 100000 },
  { label: '20만 원 미만', value: 200000 },
]

/** 상의와 하의는 필수, 아우터는 선택 */
export const STEPS: { category: StepCategory; label: string; required: boolean }[] = [
  { category: 'TOP', label: '상의', required: true },
  { category: 'BOTTOM', label: '하의', required: true },
  { category: 'OUTER', label: '아우터', required: false },
]
