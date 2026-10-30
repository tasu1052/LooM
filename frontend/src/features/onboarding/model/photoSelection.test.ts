import { describe, expect, it } from 'vitest'
import {
  canCompletePhotoSelection,
  createPhotoSelection,
  nextPhotoPage,
  previousPhotoPage,
  selectedClothesIds,
  togglePhoto,
} from './photoSelection'

describe('옷 이미지 선택', () => {
  it('각 화면에서 1개 이상 선택해야 진행하며 5개 화면을 모두 선택해야 완료한다', () => {
    let selection = createPhotoSelection()
    expect(nextPhotoPage(selection)).toBe(selection)

    for (let page = 0; page < 5; page++) {
      expect(canCompletePhotoSelection(selection)).toBe(false)
      selection = togglePhoto(selection, page + 1)
      if (page < 4) selection = nextPhotoPage(selection)
    }

    expect(canCompletePhotoSelection(selection)).toBe(true)
    expect(selectedClothesIds(selection)).toEqual([1, 2, 3, 4, 5])
  })

  it('여러 개 선택과 해제를 허용하고 이전 화면으로 돌아가도 선택을 유지한다', () => {
    let selection = togglePhoto(createPhotoSelection(), 10)
    selection = togglePhoto(selection, 11)
    selection = nextPhotoPage(selection)
    selection = togglePhoto(selection, 10)
    selection = previousPhotoPage(selection)

    expect(selection.selectedByPage[0]).toEqual([10, 11])
    expect(selectedClothesIds(selection)).toEqual([10, 11])
    selection = togglePhoto(selection, 10)
    selection = togglePhoto(selection, 11)
    expect(nextPhotoPage(selection)).toBe(selection)
  })
})
