import { cn } from '../utils/cn'
import connector from '../../assets/figma/landing-set-connector.svg'

type OutfitSlotProps = {
  state: 'filled' | 'current' | 'empty-current' | 'next'
  category: string
  item?: string
  src?: string | null
  alt: string
  onClear?: () => void
  showConnector?: boolean
}

/** 추천 단계 또는 코디의 슬롯 상태와 선택한 상품을 표시한다. */
export function OutfitSlot({
  state,
  category,
  item,
  src,
  alt,
  onClear,
  showConnector = false,
}: OutfitSlotProps) {
  const filled = state === 'filled' || state === 'current'
  return (
    <>
      <div
        className={cn(
          'flex h-23.5 items-center gap-4 border px-2.5 py-2.5',
          state === 'filled' && 'border-line-strong',
          state === 'current' && 'border-2 border-accent',
          state === 'empty-current' && 'border-2 border-dashed border-accent',
          state === 'next' && 'border-dashed border-line',
        )}
      >
        <div className={cn('h-18 w-14 shrink-0', filled && 'bg-placeholder')}>
          {filled && src && <img src={src} alt={alt} className="size-full object-cover" />}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span
            className={cn(
              'font-mono text-label-mono-small uppercase',
              state === 'current' || state === 'empty-current' ? 'text-fg-accent' : 'text-fg-muted',
            )}
          >
            {category}
          </span>
          <span className="line-clamp-2 break-words text-ui-item-name">
            {item ?? (state === 'next' ? '다음 단계' : '고르는 중')}
          </span>
        </div>
        {filled && onClear && (
          <button
            type="button"
            onClick={onClear}
            aria-label={category + ' 제거'}
            className="border-0 bg-transparent p-2 text-fg"
          >
            ×
          </button>
        )}
      </div>
      {showConnector && (
        <div aria-hidden className="relative h-5.5">
          <img
            src={connector}
            alt=""
            width={22}
            height={2}
            className="absolute top-2.5 left-6.25 rotate-90"
          />
        </div>
      )}
    </>
  )
}
