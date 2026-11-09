import { describe, expect, it } from 'vitest'
import { firstPage, nextPage, PAGE_SIZE } from './candidatePages'
import type { RecommendItem } from './types'

const items = (count: number): RecommendItem[] =>
  Array.from({ length: count }, (_, i) => ({
    clothesId: i + 1,
    name: `옷 ${i + 1}`,
    price: '10000.00',
    imageUrl: null,
    purchaseUrl: null,
    available: true,
  }))
const ids = (list: RecommendItem[]) => list.map((item) => item.clothesId)

/** 항상 남은 것 중 첫 번째를 고르는 random. 결과를 예측할 수 있게 한다 */
const first = () => 0

describe('후보 8개씩 보여주기 (#96)', () => {
  it('처음 화면은 점수 상위 8개다', () => {
    const shown = firstPage(items(40))
    expect(ids(shown.page)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    expect(shown.seen.size).toBe(PAGE_SIZE)
  })

  it('다른 추천은 아직 안 본 카드에서 8개를 고르고, 화면에서는 점수 순서를 지킨다', () => {
    const all = items(40)
    let shown = firstPage(all)
    const seenSoFar = new Set(ids(shown.page))

    for (let round = 0; round < 4; round++) {
      shown = nextPage(all, shown, Math.random)
      expect(shown.page).toHaveLength(8)
      for (const id of ids(shown.page)) {
        expect(seenSoFar.has(id)).toBe(false)
        seenSoFar.add(id)
      }
      const pageIds = ids(shown.page)
      expect(pageIds).toEqual([...pageIds].sort((a, b) => a - b))
    }
    // 40개를 5화면에 모두 한 번씩 봤다
    expect(seenSoFar.size).toBe(40)
  })

  it('남은 게 8개 미만이면 남은 만큼만 보여준다', () => {
    const all = items(12)
    const shown = nextPage(all, firstPage(all), first)
    expect(ids(shown.page)).toEqual([9, 10, 11, 12])
  })

  it('다 봤으면 지금 화면을 뺀 전체에서 새 바퀴를 시작한다', () => {
    const all = items(12)
    const last = nextPage(all, firstPage(all), first) // 9~12
    const again = nextPage(all, last, first)

    expect(again.page).toHaveLength(8)
    expect(ids(again.page).some((id) => id >= 9)).toBe(false)
    expect(again.seen).toEqual(new Set(ids(again.page)))
  })

  it('8개 이하면 처음 화면이 전부다', () => {
    expect(ids(firstPage(items(5)).page)).toEqual([1, 2, 3, 4, 5])
    expect(firstPage([]).page).toEqual([])
  })
})
