import { HangerIcon } from '../../../shared/ui/HangerIcon'
import { ProductImage } from '../../../shared/ui/ProductImage'
import { cn } from '../../../shared/utils/cn'
import { formatPrice } from '../../../shared/utils/formatPrice'
import type { Feedback, RecommendItem } from '../types'

type Props = {
  item: RecommendItem
  /** 이미 보낸 피드백. 있으면 사진 왼쪽 위에 뱃지 */
  feedback?: Feedback
  isSaved: boolean
  /** 카드 본문 클릭 → 오른쪽 상세 패널 (피드백 · 구매는 거기서) */
  onOpen: () => void
  /** 가격 줄 오른쪽 [옷걸이 담기] / [✓ 담음] — 다시 누르면 해제 (아이콘: S15P31A104-182) */
  onToggleSave: () => void
}

/**
 * 단벌 추천 후보 1개 (오늘의 단벌 시안). 카드는 사진 · 이름 · 가격 · 담기, 피드백 · 구매는 상세 패널로.
 * 담기는 가격 줄 오른쪽에 늘 보인다
 */
export function CandidateCard({ item, feedback, isSaved, onOpen, onToggleSave }: Props) {
  const disabled = !item.available
  return (
    <li className={cn('flex min-w-0 flex-col', disabled && 'opacity-30')}>
      <button
        type="button"
        onClick={onOpen}
        aria-label={`${item.name} 자세히 보기`}
        className="flex w-full cursor-pointer flex-col border-0 bg-transparent p-0 text-left"
      >
        <span className="relative block aspect-4/5 w-full overflow-hidden bg-placeholder">
          <ProductImage
            src={item.imageUrl}
            alt=""
            className="absolute inset-0 size-full object-contain mix-blend-multiply"
          />
          {feedback && (
            <span
              className={cn(
                'absolute top-3 left-3 bg-surface px-2 py-1 font-mono text-[10px] leading-none font-medium tracking-[0.1em]',
                feedback === 'LIKE' ? 'text-fg-accent' : 'text-fg-muted',
              )}
            >
              {feedback === 'LIKE' ? '좋아요' : '별로예요'}
            </span>
          )}
        </span>
        {/* 쇼핑몰 상품명은 품번까지 붙어 길다 → 두 줄까지만, 넘치면 … (전체는 title 툴팁).
            한 줄짜리도 두 줄 높이를 잡아 같은 줄 카드끼리 가격 높이가 맞는다 */}
        <span
          title={item.name}
          className="mt-3 line-clamp-2 min-h-[2lh] text-body-small [overflow-wrap:anywhere] text-fg-secondary"
        >
          {item.name}
        </span>
      </button>
      {/* 가격 왼쪽 · 담기 오른쪽 한 줄. 담기는 카드 버튼 밖이라 눌러도 상세가 열리지 않는다 */}
      <div className="mt-1 flex items-center justify-between gap-2">
        <span className="text-body-small text-fg-secondary">
          {disabled ? '판매 종료' : formatPrice(item.price)}
        </span>
        {!disabled && (
          <button
            type="button"
            aria-pressed={isSaved}
            aria-label={isSaved ? `${item.name} 담기 해제` : `${item.name} 옷장에 담기`}
            onClick={onToggleSave}
            className={cn(
              'inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 border border-solid border-line-strong px-3 text-body-caption font-semibold',
              isSaved ? 'bg-inverse text-fg-inverse' : 'bg-surface text-fg hover:bg-sunken',
            )}
          >
            {isSaved ? (
              '✓ 담음'
            ) : (
              <>
                <HangerIcon className="size-4" />
                담기
              </>
            )}
          </button>
        )}
      </div>
    </li>
  )
}
