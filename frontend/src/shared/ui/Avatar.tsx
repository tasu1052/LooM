import type { HTMLAttributes, Ref } from 'react'
import { cn } from '../utils/cn'

export type AvatarProps = HTMLAttributes<HTMLSpanElement> & {
  /** 닉네임 첫 글자 */
  initial: string
  ref?: Ref<HTMLSpanElement>
}

/**
 * 사용자 이니셜 원 (Figma Avatar 42:9). 36px, 1px 잉크 보더.
 *
 * - TopNav 오른쪽 · 마이페이지 진입처럼 "내 계정" 자리에 쓴다
 * - 누르는 동작이 필요하면 `<Link>` · `<button>` 으로 감싸고 그쪽에 aria-label 을 준다
 */
export function Avatar({ initial, className, ...props }: AvatarProps) {
  return (
    <span
      {...props}
      className={cn(
        'inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-line-strong bg-surface text-ui-avatar text-fg',
        className,
      )}
    >
      {initial}
    </span>
  )
}
