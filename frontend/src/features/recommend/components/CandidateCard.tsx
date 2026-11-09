import { Button } from '../../../shared/ui/Button'
import { cn } from '../../../shared/utils/cn'
import { formatPrice } from '../../../shared/utils/formatPrice'
import type { Feedback, RecommendItem } from '../types'

type Props = {
  item: RecommendItem
  /** 이미 보낸 피드백. 있으면 버튼 둘 다 잠긴다 (#54) */
  feedback?: Feedback
  isSaved: boolean
  /** 단계별에서만 있다. 없으면(단벌 추천) 카드 본문은 선택 버튼이 아니다 */
  onSelect?: () => void
  onFeedback: (feedback: Feedback) => void
  onSave: () => void
}

// ponytail: -80 ProductCard · Feedback Button 이 shared/ui 에 생기면 이 카드의 표시 부분을 그걸로 교체
/** 후보 1개. 이미지 · 이름 · 가격 · 구매 링크 · 좋아요/싫어요 · 이 단품만 담기 · (단계별이면) 선택 */
export function CandidateCard({ item, feedback, isSaved, onSelect, onFeedback, onSave }: Props) {
  const disabled = !item.available
  const body = (
    <>
      {item.imageUrl ? (
        <img src={item.imageUrl} alt={item.name} className="aspect-4/5 w-full object-cover" />
      ) : (
        <div aria-hidden className="aspect-4/5 w-full bg-placeholder" />
      )}
      {feedback === 'LIKE' && (
        <span className="absolute top-2 right-2 bg-page px-2 font-mono text-label-mono-small uppercase text-fg-accent">
          Like
        </span>
      )}
      <p className="mt-3 text-ui-item-name text-fg">{item.name}</p>
      <p className="mt-1 text-body-small text-fg-secondary">
        {disabled ? '판매 종료' : formatPrice(item.price)}
      </p>
    </>
  )
  return (
    <li
      className={cn(
        'flex flex-col gap-3',
        disabled && 'opacity-30',
        feedback === 'DISLIKE' && 'opacity-60',
      )}
    >
      {onSelect ? (
        <button
          type="button"
          disabled={disabled}
          aria-label={`${item.name} 선택`}
          onClick={onSelect}
          className="relative block w-full border-0 bg-transparent p-0 text-left enabled:cursor-pointer"
        >
          {body}
        </button>
      ) : (
        <div className="relative w-full">{body}</div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="ghost"
          size="md"
          aria-pressed={feedback === 'LIKE'}
          disabled={disabled || feedback !== undefined}
          onClick={() => onFeedback('LIKE')}
          className={cn('h-8 px-2 text-body-caption', feedback === 'LIKE' && 'text-fg-accent')}
        >
          좋아요
        </Button>
        <Button
          variant="ghost"
          size="md"
          aria-pressed={feedback === 'DISLIKE'}
          disabled={disabled || feedback !== undefined}
          onClick={() => onFeedback('DISLIKE')}
          className="h-8 px-2 text-body-caption"
        >
          별로예요
        </Button>
        <Button
          variant="secondary"
          size="md"
          disabled={disabled || isSaved}
          onClick={onSave}
          className="ml-auto h-8 px-3 text-body-caption"
        >
          {isSaved ? '담김' : '담기'}
        </Button>
        {item.purchaseUrl && (
          <a
            href={item.purchaseUrl}
            target="_blank"
            rel="noreferrer"
            className="text-ui-link text-fg-muted"
          >
            구매
          </a>
        )}
      </div>
    </li>
  )
}
