import { SLOTS, type ClothesSummary, type OutfitResponse } from './types'

/** 코디에 든 옷만 슬롯 순서(상의 → 하의 → 아우터 …)로 */
export function piecesOf(outfit: OutfitResponse) {
  return SLOTS.flatMap(({ slot, label }) => {
    const item = outfit.clothesList[slot]
    return item ? [{ slot, label, item }] : []
  })
}

/** 판매 중인 옷 가격 합 (KRW 문자열 #61). 가격을 못 읽으면 0 으로 친다 */
export function totalPrice(items: ClothesSummary[]) {
  return items
    .filter((item) => item.available)
    .reduce((sum, item) => sum + (Number(item.price) || 0), 0)
}
