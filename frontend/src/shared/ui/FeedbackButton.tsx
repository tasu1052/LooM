import type { ButtonHTMLAttributes } from 'react'
import { cn } from '../utils/cn'

type FeedbackButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type' | 'children'> & {
  feedback: 'like' | 'dislike'
  selected?: boolean
}

/** 상품 상세의 좋아요 또는 별로예요 선택 버튼. 선택과 잠금 상태는 부모가 관리한다. */
export function FeedbackButton({
  feedback,
  selected = false,
  className,
  ...props
}: FeedbackButtonProps) {
  return (
    <button
      {...props}
      type="button"
      aria-pressed={selected}
      className={cn(
        'inline-flex h-11.5 items-center justify-center gap-1 border border-line-strong bg-transparent px-6 text-body-small-strong text-fg disabled:cursor-not-allowed disabled:opacity-30',
        selected && feedback === 'like' && 'border-accent bg-accent text-fg-inverse',
        selected && feedback === 'dislike' && 'bg-inverse text-fg-inverse',
        className,
      )}
    >
      <span aria-hidden>{feedback === 'like' ? '♡' : '×'}</span>
      {feedback === 'like' ? '좋아요' : '별로예요'}
    </button>
  )
}
