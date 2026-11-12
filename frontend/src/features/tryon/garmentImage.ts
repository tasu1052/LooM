import { SLOTS, type ClothesSummary, type Slot } from '../outfit/types'

const WIDTH = 512

/** 사진상 원피스 · 액세서리는 상의 · 하의 · 아우터 합성에 맞지 않아 착장 대상에서 뺀다 (S15P31A104-163) */
const EXCLUDED_TYPES = ['dress', 'accessory']

/**
 * 착장에 쓸 단품을 슬롯 순서(상의 → 하의 → 아우터)로 고른다. 합성 이미지와 프롬프트가 같은 목록을 써야
 * 이미지에 없는 옷이 프롬프트에 들어가지 않는다. 판매 종료 · 이미지 없음 · 원피스 · 액세서리는 뺀다.
 */
export function tryOnItems(clothesList: Partial<Record<Slot, ClothesSummary>>) {
  return SLOTS.flatMap(({ slot }) => {
    const item = clothesList[slot]
    const usable =
      !!item?.imageUrl && item.available && !EXCLUDED_TYPES.includes(item.visualAttrs?.type ?? '')
    return usable ? [{ slot, item }] : []
  })
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    // 쇼핑몰 CDN 이 CORS 를 허용해야 캔버스에 그릴 수 있다. 막히면 BE 이미지 프록시 (별도 티켓)
    image.crossOrigin = 'anonymous'
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(src))
    image.src = src
  })
}

/**
 * 코디의 단품 이미지를 슬롯 순서(상의 → 하의 → 아우터 …)로 세로 합성한 JPEG base64 (data: 접두사 없음).
 * Decart set_image 는 1장이 전체 상태라 여러 의류를 한 장에 붙여 보낸다 (-62 결정 3).
 * 판매 종료 · 이미지 없는 단품은 건너뛴다. 그릴 게 없으면 throw
 */
export async function composeOutfitImage(clothesList: Partial<Record<Slot, ClothesSummary>>) {
  const urls = tryOnItems(clothesList).map(({ item }) => item.imageUrl as string)
  if (urls.length === 0) throw new Error('이미지가 있는 단품이 없어요.')

  const images = await Promise.all(urls.map(loadImage))
  const heights = images.map((image) =>
    Math.round((image.naturalHeight / image.naturalWidth) * WIDTH),
  )
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = heights.reduce((sum, h) => sum + h, 0)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('캔버스를 만들지 못했어요.')
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  let y = 0
  images.forEach((image, index) => {
    context.drawImage(image, 0, y, WIDTH, heights[index])
    y += heights[index]
  })
  // toDataURL 은 CORS 없이 그린 이미지가 있으면 SecurityError
  return canvas.toDataURL('image/jpeg', 0.9).replace(/^data:image\/jpeg;base64,/, '')
}
