import type { HTMLAttributes, Ref } from 'react'
import { cn } from '../utils/cn'

export type LogoProps = HTMLAttributes<HTMLSpanElement> & {
  tone?: 'ink' | 'inverse'
  ref?: Ref<HTMLSpanElement>
}

/**
 * LooM 워드마크 (Figma Logo 42:7). 로고 파일이 확정되기 전까지 쓰는 Bodoni Moda 텍스트.
 *
 * - `ink`: 흰 배경 위 · `inverse`: 검정 칩 안에 흰 글자
 * - 홈으로 가는 링크가 필요하면 `<Link aria-label="Loom 홈"><Logo /></Link>` 로 감싼다
 */
export function Logo({ tone = 'ink', className, ...props }: LogoProps) {
  return (
    <span
      {...props}
      className={cn(
        'inline-flex shrink-0 items-center justify-center whitespace-nowrap font-display text-brand-logo',
        tone === 'ink' ? 'text-fg' : 'bg-inverse p-2 text-fg-inverse',
        className,
      )}
    >
      LooM
    </span>
  )
}
