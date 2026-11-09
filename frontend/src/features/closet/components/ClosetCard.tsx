import { Badge } from '../../../shared/ui/Badge'
import { Button } from '../../../shared/ui/Button'
import { cn } from '../../../shared/utils/cn'
import { formatPrice } from '../../../shared/utils/formatPrice'
import { SLOT_LABELS, SLOT_ORDER, type ClosetItem, type ClothesSummary } from '../types'

type Props = {
  item: ClosetItem
  /** 카드 본문 클릭 = 오른쪽 내 코디에 담기 (단벌은 슬롯으로, 세트는 그대로) */
  onPick: () => void
  onDelete: () => void
}

function ClothesImage({ clothes }: { clothes: ClothesSummary }) {
  if (!clothes.imageUrl) return <div aria-hidden className="aspect-4/5 w-full bg-placeholder" />
  return (
    <img
      src={clothes.imageUrl}
      alt={clothes.name ?? ''}
      className="aspect-4/5 w-full object-cover"
    />
  )
}

/** 옷장 카드 1장. SINGLE 은 단벌 1개, SET 은 슬롯 구성을 보여 준다. 삭제된 의류는 흐리게 (spec/04) */
export function ClosetCard({ item, onPick, onDelete }: Props) {
  if (item.type === 'SINGLE' && item.clothes) {
    const clothes = item.clothes
    return (
      <li className="flex flex-col gap-3">
        <button
          type="button"
          disabled={!clothes.available}
          aria-label={`${clothes.name ?? '판매 종료된 단벌'} 코디에 담기`}
          onClick={onPick}
          className={cn(
            'block w-full border-0 bg-transparent p-0 text-left enabled:cursor-pointer',
            !clothes.available && 'opacity-30',
          )}
        >
          <ClothesImage clothes={clothes} />
          <p className="mt-3 text-ui-item-name break-words text-fg">
            {clothes.name ?? '판매 종료된 단벌'}
          </p>
          <p className="mt-1 text-body-small text-fg-secondary">
            {clothes.available && clothes.price !== null ? formatPrice(clothes.price) : '판매 종료'}
          </p>
        </button>
        <div className="mt-auto flex items-center gap-2">
          {clothes.available && clothes.purchaseUrl && (
            <a
              href={clothes.purchaseUrl}
              target="_blank"
              rel="noreferrer"
              className="text-ui-link text-fg-muted"
            >
              구매
            </a>
          )}
          <Button
            variant="ghost"
            size="md"
            aria-label={`${clothes.name ?? '판매 종료된 단벌'} 삭제`}
            onClick={onDelete}
            className="ml-auto h-8 px-2 text-body-caption"
          >
            삭제
          </Button>
        </div>
      </li>
    )
  }

  const slots = SLOT_ORDER.filter((slot) => item.clothesList?.[slot])
  return (
    <li className="flex flex-col gap-3 border border-line p-4">
      <div className="flex items-center justify-between">
        <Badge tone="ink">Set</Badge>
        <Button
          variant="ghost"
          size="md"
          aria-label={`세트 ${item.closetEntryId} 삭제`}
          onClick={onDelete}
          className="h-8 px-2 text-body-caption"
        >
          삭제
        </Button>
      </div>
      <button
        type="button"
        aria-label={`세트 ${item.closetEntryId} 코디에 담기`}
        onClick={onPick}
        className="block w-full cursor-pointer border-0 bg-transparent p-0 text-left"
      >
        <div className="grid grid-cols-2 gap-3">
          {slots.map((slot) => {
            const clothes = item.clothesList![slot]!
            return (
              <figure
                key={slot}
                className={cn('m-0 flex flex-col gap-1', !clothes.available && 'opacity-30')}
              >
                <ClothesImage clothes={clothes} />
                {/* 상품명은 빼고 슬롯 라벨만 — 내 코디 패널과 같은 패턴 (S15P31A104-147) */}
                <figcaption className="text-body-caption text-fg-muted">
                  {clothes.available ? SLOT_LABELS[slot] : `${SLOT_LABELS[slot]} · 판매 종료`}
                </figcaption>
              </figure>
            )
          })}
        </div>
      </button>
    </li>
  )
}
