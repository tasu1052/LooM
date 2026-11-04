import { apiRequest } from '../../shared/api/client'
import type { ClosetCategory, ClosetListResponse, ClosetType, OutfitResponse, Slot } from './types'

/** 한 페이지 12개 — 스크롤 없이 페이지를 바꿀 수 있는 높이로 맞춘다 */
export const CLOSET_PAGE_SIZE = 12

/** CLOSET-01 옷장 조회. category 는 type=SINGLE 일 때만 의미 있다 (ALL 은 서버가 무시) */
export async function getClosetItems(
  params: { type: ClosetType; category?: ClosetCategory | null; page?: number },
  signal?: AbortSignal,
) {
  const query = new URLSearchParams({ type: params.type })
  if (params.type === 'SINGLE' && params.category) query.set('category', params.category)
  if (params.page) query.set('page', String(params.page))
  query.set('size', String(CLOSET_PAGE_SIZE))
  const result = await apiRequest<ClosetListResponse>(`/closet?${query.toString()}`, { signal })
  if (!result || !Array.isArray(result.items) || typeof result.totalPages !== 'number')
    throw new Error('옷장 응답 형식을 확인해주세요.')
  return result
}

/** CLOSET-04 단품 삭제. hard delete, 세트 · 코디는 남는다 (#60). 2회째는 404 */
export async function deleteClosetClothes(closetClothesId: number) {
  await apiRequest(`/closet/clothes/${closetClothesId}`, { method: 'DELETE' })
}

/** CLOSET-05 세트 삭제. 구성 단벌 · 이 세트로 만든 코디는 남는다 (#60). 2회째는 404 */
export async function deleteClosetOutfit(closetOutfitId: number) {
  await apiRequest(`/closet/outfits/${closetOutfitId}`, { method: 'DELETE' })
}

/** OUTFIT-01 코디 생성. 슬롯 조합 또는 세트 그대로(closetOutfitId) 중 하나만 보낸다 */
export async function createOutfit(
  body: { clothesList: Partial<Record<Slot, number>> } | { closetOutfitId: number },
) {
  const result = await apiRequest<{ outfitId: number }>('/outfits', { method: 'POST', json: body })
  return result.outfitId
}

/** OUTFIT-05 코디 삭제. hard delete, 구성 단벌 · 유래 세트는 그대로 (#60). 2회째는 404 */
export async function deleteOutfit(outfitId: number) {
  await apiRequest(`/outfits/${outfitId}`, { method: 'DELETE' })
}

// ponytail: 내 코디는 첫 100개만. 100개 넘으면 무한 스크롤 추가
/** OUTFIT-02 코디 목록 */
export async function getOutfits(signal?: AbortSignal) {
  const result = await apiRequest<{ items: OutfitResponse[] }>('/outfits?page=0&size=100', {
    signal,
  })
  if (!result || !Array.isArray(result.items)) throw new Error('코디 응답 형식을 확인해주세요.')
  return result.items
}
