/** 슬롯 키 — cody.clothes_list · closet_outfits.clothes_list 와 동일 (#32) */
export type Slot = 'top' | 'bottom' | 'outer' | 'shoes' | 'hat'

export const SLOTS: { slot: Slot; label: string; category: string; required: boolean }[] = [
  { slot: 'top', label: '상의', category: 'TOP', required: true },
  { slot: 'bottom', label: '하의', category: 'BOTTOM', required: true },
  { slot: 'outer', label: '아우터', category: 'OUTER', required: false },
  { slot: 'shoes', label: '신발', category: 'SHOES', required: false },
  { slot: 'hat', label: '모자', category: 'HAT', required: false },
]

/** CLOSET · OUTFIT 공통 의류 요약 (closet.md 공통). 삭제된 의류는 clothesId 만 + available=false */
export type ClothesSummary = {
  clothesId: number
  name: string | null
  price: string | null
  imageUrl: string | null
  purchaseUrl: string | null
  category: string | null
  available: boolean
}

/** OUTFIT-02 · 03 (outfit-list.md) */
export type OutfitResponse = {
  outfitId: number
  closetOutfitId: number | null
  createdAt: string
  clothesList: Partial<Record<Slot, ClothesSummary>>
}

/** CLOSET-01 항목 (closet-list.md). 코디 만들기 후보로만 쓴다 */
export type ClosetItem = {
  type: 'SINGLE' | 'SET'
  closetEntryId: number
  createdAt: string
  clothes?: ClothesSummary
  clothesList?: Partial<Record<Slot, ClothesSummary>>
}

export type PageResponse<T> = {
  items: T[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}
