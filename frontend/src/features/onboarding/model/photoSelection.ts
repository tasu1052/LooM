/** 화면별 의류 ID 선택 상태. 실제 데이터는 추후 온보딩 이미지 API에서 받는다. */
export type PhotoSelection = {
  page: number
  selectedByPage: number[][]
}

export const PHOTO_SELECTION_PAGES = 5
export const PHOTOS_PER_PAGE = 9

export function createPhotoSelection(): PhotoSelection {
  return { page: 0, selectedByPage: Array.from({ length: PHOTO_SELECTION_PAGES }, () => []) }
}

export function togglePhoto(selection: PhotoSelection, clothesId: number): PhotoSelection {
  const current = selection.selectedByPage[selection.page]
  if (!current || !Number.isSafeInteger(clothesId) || clothesId <= 0) return selection

  const next = current.includes(clothesId)
    ? current.filter((id) => id !== clothesId)
    : [...current, clothesId]
  return {
    ...selection,
    selectedByPage: selection.selectedByPage.map((ids, index) =>
      index === selection.page ? next : ids,
    ),
  }
}

export function previousPhotoPage(selection: PhotoSelection): PhotoSelection {
  return selection.page > 0 ? { ...selection, page: selection.page - 1 } : selection
}

export function nextPhotoPage(selection: PhotoSelection): PhotoSelection {
  const selected = selection.selectedByPage[selection.page]
  if (!selected?.length || selection.page >= PHOTO_SELECTION_PAGES - 1) return selection
  return { ...selection, page: selection.page + 1 }
}

export function canCompletePhotoSelection(selection: PhotoSelection): boolean {
  return (
    selection.page === PHOTO_SELECTION_PAGES - 1 &&
    selection.selectedByPage.length === PHOTO_SELECTION_PAGES &&
    selection.selectedByPage.every((ids) => ids.length > 0)
  )
}

export function selectedClothesIds(selection: PhotoSelection): number[] {
  return [...new Set(selection.selectedByPage.flat())]
}
