/** 슬롯 키 — cody.clothes_list · closet_outfits.clothes_list 와 동일 (#32) */
export type Slot = 'top' | 'bottom' | 'outer' | 'shoes' | 'hat'

export const SLOT_LABELS: Record<Slot, string> = {
  top: '상의',
  bottom: '하의',
  outer: '아우터',
  shoes: '신발',
  hat: '모자',
}

/** 세트 카드의 슬롯 표시 순서 (#32) */
export const SLOT_ORDER: Slot[] = ['top', 'bottom', 'outer', 'shoes', 'hat']

export type ClosetType = 'ALL' | 'SINGLE' | 'SET'

/** CLOSET-01 단품 2차 필터 (closet-list.md). null 이면 필터 없음 */
export type ClosetCategory = 'TOP' | 'BOTTOM' | 'OUTER'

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

/** CLOSET-01 항목 (closet-list.md). clothes(SINGLE) · clothesList(SET) 둘 중 하나만 있다 */
export type ClosetItem = {
  type: 'SINGLE' | 'SET'
  closetEntryId: number
  createdAt: string
  clothes?: ClothesSummary
  clothesList?: Partial<Record<Slot, ClothesSummary>>
}

export type ClosetListResponse = {
  items: ClosetItem[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

/** OUTFIT-02 · 03 (outfit-list.md) */
export type OutfitResponse = {
  outfitId: number
  closetOutfitId: number | null
  createdAt: string
  clothesList: Partial<Record<Slot, ClothesSummary>>
}

/** 조합 중인 코디. fromSetId 는 세트를 그대로 담고 아직 안 바꿨을 때만 — 유래 기록용 (#76) */
export type CodyDraft = {
  slots: Partial<Record<Slot, ClothesSummary>>
  fromSetId: number | null
}

export const EMPTY_DRAFT: CodyDraft = { slots: {}, fromSetId: null }

/** 단벌의 category → 코디 슬롯. 슬롯 밖 카테고리(삭제된 의류 포함)는 null */
export function slotOfCategory(category: string | null): Slot | null {
  const key = (category ?? '').toLowerCase()
  return (SLOT_ORDER as string[]).includes(key) ? (key as Slot) : null
}

/** 같은 숫자가 단벌 · 세트에 각각 있을 수 있어 카드 키는 type 과 조합한다 (closet-list.md) */
export function closetItemKey(item: Pick<ClosetItem, 'type' | 'closetEntryId'>) {
  return `${item.type}-${item.closetEntryId}`
}

/** 전체(ALL) 탭은 제거 — API 의 type=ALL 은 계약 유지, FE 만 미사용 (S15P31A104-136) */
export const CLOSET_TABS: { label: string; value: ClosetType }[] = [
  { label: '단벌', value: 'SINGLE' },
  { label: '세트', value: 'SET' },
]

export const CATEGORY_CHIPS: { label: string; value: ClosetCategory | null }[] = [
  { label: '전체', value: null },
  { label: '상의', value: 'TOP' },
  { label: '하의', value: 'BOTTOM' },
  { label: '아우터', value: 'OUTER' },
]
