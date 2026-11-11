import { apiRequest } from '../../shared/api/client'
import type { CreateRecommendationRequest, Feedback, RecommendationResponse } from './types'

/** RECOM-01. 한 단계 후보 ≤ 40개, 점수 내림차순 (#96). 화면은 8개씩 보여준다. 403 은 client 가 온보딩 상태로 바꾼다 */
export async function createRecommendation(
  body: CreateRecommendationRequest,
  signal?: AbortSignal,
) {
  const result = await apiRequest<RecommendationResponse>('/recommendations', {
    method: 'POST',
    json: body,
    signal,
  })
  if (!result || typeof result.recommendationId !== 'number' || !Array.isArray(result.items))
    throw new Error('추천 응답 형식을 확인해주세요.')
  return result
}

/** RECOM-03 · 04. 1회만, 변경 · 취소 불가 (#54). 2회째는 409 */
export async function sendFeedback(clothesId: number, feedback: Feedback) {
  await apiRequest(`/clothes/${clothesId}/${feedback === 'LIKE' ? 'like' : 'dislike'}`, {
    method: 'POST',
  })
}

/** CLOSET-02 이 단품만 담기. 이미 있으면 409 */
export async function addClosetClothes(clothesId: number) {
  const result = await apiRequest<{ closetClothesId: number }>('/closet/clothes', {
    method: 'POST',
    json: { clothesId },
  })
  return result.closetClothesId
}

/** CLOSET-04 단품 빼기 — 단벌 추천에서 [✓ 담음] 을 다시 누를 때. 이미 없으면 404 */
export async function removeClosetClothes(closetClothesId: number) {
  await apiRequest(`/closet/clothes/${closetClothesId}`, { method: 'DELETE' })
}

/** CLOSET-03 세트 담기. 키는 top · bottom · outer (소문자). 같은 구성이면 409 */
export async function addClosetOutfit(clothesIds: Record<string, number>) {
  const result = await apiRequest<{ closetOutfitId: number }>('/closet/outfits', {
    method: 'POST',
    json: { clothesIds },
  })
  return result.closetOutfitId
}
