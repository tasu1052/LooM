/** 슬롯 키 — cody.clothes_list · closet_outfits.clothes_list 와 동일 (#32, 신발 · 모자 없음 #103) */
export type Slot = 'top' | 'bottom' | 'outer'

export const SLOTS: { slot: Slot; label: string; category: string; required: boolean }[] = [
  { slot: 'top', label: '상의', category: 'TOP', required: true },
  { slot: 'bottom', label: '하의', category: 'BOTTOM', required: true },
  { slot: 'outer', label: '아우터', category: 'OUTER', required: false },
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
  // 착장 프롬프트용 속성 (closet.md, S15P31A104-161). 값이 없으면 null
  signatureColor?: string | null
  fit?: string | null
  pattern?: string | null
  silhouette?: string | null
  materialTexture?: string | null
  visualAttrs?: VisualAttrs | null
}

/** 사진에서 본 의류 속성 (erd.md visual_attrs). 하의의 sleeve · neck 은 null */
export type VisualAttrs = {
  type?: string | null
  length?: string | null
  sleeve?: string | null
  logo?: string | null
  neck?: string | null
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
