import heart from '../../assets/figma/like-heart.svg'
import { cn } from '../utils/cn'

/** 상품 카드의 좋아요 결과를 나타내는 표시. 동작은 FeedbackButton에서 처리한다. */
export function LikeMark({ className }: { className?: string }) {
  return (
    <span
      aria-label="좋아요"
      className={cn('inline-flex size-7 items-center justify-center bg-surface', className)}
    >
      <img src={heart} alt="" />
    </span>
  )
}
