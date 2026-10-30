import { apiRequest } from '../../shared/api/client'
import type { ClosetItem, OutfitResponse, PageResponse, Slot } from './types'

/** OUTFIT-02 */
export function listOutfits(page = 0, size = 20, signal?: AbortSignal) {
  return apiRequest<PageResponse<OutfitResponse>>(`/outfits?page=${page}&size=${size}`, { signal })
}

/** OUTFIT-03. 없음 · 타인 소유 404 */
export function getOutfit(outfitId: number, signal?: AbortSignal) {
  return apiRequest<OutfitResponse>(`/outfits/${outfitId}`, { signal })
}

/** OUTFIT-01. clothesList(슬롯 조합) 또는 closetOutfitId(세트 그대로) 중 하나 */
export async function createOutfit(
  body: { clothesList: Partial<Record<Slot, number>> } | { closetOutfitId: number },
) {
  const result = await apiRequest<{ outfitId: number }>('/outfits', { method: 'POST', json: body })
  return result.outfitId
}

/** OUTFIT-05. hard delete */
export function deleteOutfit(outfitId: number) {
  return apiRequest(`/outfits/${outfitId}`, { method: 'DELETE' })
}

// ponytail: 옷장 후보는 한 페이지(100)만 읽는다. 옷장이 100벌 넘으면 페이지 넘기기 추가
/** CLOSET-01 type=SINGLE. 코디 만들기 후보 (내 옷장 단벌만) */
export function listClosetSingles(category: string, signal?: AbortSignal) {
  return apiRequest<PageResponse<ClosetItem>>(
    `/closet?type=SINGLE&category=${category}&page=0&size=100`,
    { signal },
  )
}

/** CLOSET-01 type=SET. 세트 그대로 코디 만들기 후보 */
export function listClosetSets(signal?: AbortSignal) {
  return apiRequest<PageResponse<ClosetItem>>('/closet?type=SET&page=0&size=100', { signal })
}
