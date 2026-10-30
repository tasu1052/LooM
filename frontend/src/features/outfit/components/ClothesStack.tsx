import { formatPrice } from '../../../shared/utils/formatPrice'
import { cn } from '../../../shared/utils/cn'
import { SLOTS, type ClothesSummary, type Slot } from '../types'

type Props = {
  clothesList: Partial<Record<Slot, ClothesSummary>>
  /** 작게(목록 카드) · 크게(상세) */
  size?: 'sm' | 'lg'
  /** 빈 선택 슬롯도 dashed 로 보여줄지 (만들기 화면) */
  showEmpty?: boolean
  className?: string
}

// ponytail: -82 OutfitCard · OutfitSlot 이 shared/ui 에 생기면 교체
/** 코디 구성 단품을 슬롯 순서대로 세로 배치. 삭제된 의류는 "판매 종료" */
export function ClothesStack({ clothesList, size = 'sm', showEmpty = false, className }: Props) {
  const thumb = size === 'lg' ? 'h-30 w-24' : 'h-18 w-14'
  return (
    <ol className={cn('m-0 flex list-none flex-col gap-3 p-0', className)}>
      {SLOTS.map(({ slot, label }) => {
        const item = clothesList[slot]
        if (!item && !showEmpty) return null
        return (
          <li key={slot} className="flex items-center gap-4">
            {item?.imageUrl ? (
              <img src={item.imageUrl} alt="" className={cn(thumb, 'shrink-0 object-cover')} />
            ) : (
              <div
                aria-hidden
                className={cn(
                  thumb,
                  'shrink-0',
                  item ? 'bg-placeholder' : 'border border-dashed border-line',
                )}
              />
            )}
            <div className="min-w-0">
              <p className="font-mono text-label-mono-small uppercase text-fg-muted">{label}</p>
              {item ? (
                <>
                  <p
                    className={cn(
                      'mt-1 truncate text-ui-item-name text-fg',
                      !item.available && 'text-fg-disabled',
                    )}
                  >
                    {item.name ?? `#${item.clothesId}`}
                  </p>
                  <p className="mt-0.5 text-body-small text-fg-secondary">
                    {item.available ? formatPrice(item.price ?? '') : '판매 종료'}
                  </p>
                </>
              ) : (
                <p className="mt-1 text-body-small text-fg-disabled">비어 있음</p>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
