import { cn } from '../utils/cn'

/** 콜라주 한 칸. slot 은 cody · closet_outfits 슬롯 키 (#32) */
export type CollagePiece = {
  slot: string
  item: { imageUrl: string | null; name: string | null; available: boolean }
}

/** 겹침 순서(뒤 → 앞). 신발 · 모자는 콜라주에 넣지 않는다 */
const COLLAGE_ORDER = ['outer', 'top', 'bottom']
/** 3벌: 아우터 왼쪽 위 · 상의 오른쪽 가운데 · 하의 아래 가운데 (시안) */
const POSITION_THREE: Record<string, string> = {
  outer: 'top-[8%] left-[10%] h-[46%] w-[52%]',
  top: 'top-[22%] right-[10%] h-[40%] w-[50%]',
  bottom: 'bottom-[8%] left-[24%] h-[40%] w-[50%]',
}
/** 2벌: 어느 부위든 앞 것은 왼쪽 위, 뒤 것은 오른쪽 아래로 크게 대각선 배치 */
const POSITION_TWO = [
  'top-[6%] left-[6%] h-[54%] w-[62%]',
  'right-[6%] bottom-[6%] h-[54%] w-[62%]',
]
/** 1벌: 칸을 거의 꽉 채운다 */
const POSITION_ONE = 'inset-[6%]'

function positionOf(slot: string, index: number, count: number) {
  if (count === 1) return POSITION_ONE
  if (count === 2) return POSITION_TWO[index]
  return POSITION_THREE[slot]
}

/**
 * 코디 · 세트 옷 사진 콜라주 — 아우터(뒤) → 상의 → 하의(앞) 순으로 겹친다.
 * 내 코디 목록 카드 · 코디 상세 · 옷장 세트 카드 공용.
 * 쇼핑몰 사진마다 흰색 · 회색 배경이 달라 네모가 겹쳐 보이므로, 칸 배경을 없애고
 * 사진을 곱하기(multiply)로 섞어 흰 배경은 지우고 옷만 겹쳐 보이게 한다
 */
export function OutfitCollage({
  pieces,
  className,
}: {
  pieces: CollagePiece[]
  className?: string
}) {
  const collage = COLLAGE_ORDER.flatMap((slot) => pieces.filter((piece) => piece.slot === slot))
  return (
    <div
      className={cn(
        'relative isolate aspect-[4/5] overflow-hidden border border-solid border-line-subtle bg-surface',
        className,
      )}
    >
      {collage.map(({ slot, item }, index) => (
        <div key={slot} className={cn('absolute', positionOf(slot, index, collage.length))}>
          {item.imageUrl && (
            <img
              src={item.imageUrl}
              alt={item.available ? (item.name ?? '') : '판매 종료'}
              className={cn(
                'size-full object-contain mix-blend-multiply',
                !item.available && 'opacity-40',
              )}
            />
          )}
        </div>
      ))}
    </div>
  )
}
