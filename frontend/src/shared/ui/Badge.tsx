import { cva, type VariantProps } from 'class-variance-authority'
import type { HTMLAttributes, Ref } from 'react'
import { cn } from '../utils/cn'

// Figma Badge 42:68 — Tone
const badgeVariants = cva(
  'inline-flex h-5.5 shrink-0 items-center justify-center whitespace-nowrap px-2 font-mono text-label-mono-small uppercase',
  {
    variants: {
      tone: {
        neutral: 'bg-sunken text-fg-secondary',
        ink: 'bg-inverse text-fg-inverse',
        thread: 'bg-accent-soft text-accent-hover',
        success: 'bg-success-soft text-success',
        warning: 'bg-warning-soft text-warning',
        danger: 'bg-danger-soft text-danger',
      },
    },
    defaultVariants: { tone: 'neutral' },
  },
)

export type BadgeProps = HTMLAttributes<HTMLSpanElement> &
  VariantProps<typeof badgeVariants> & { ref?: Ref<HTMLSpanElement> }

/**
 * 상태를 알려 주는 모노 대문자 라벨 (LIVE · IN OUTFIT · WEARING NOW). 누를 수 없다.
 *
 * - `neutral`: 기본 정보 · `ink`: 강조 · `thread`: 진행 중 · 선택됨
 * - `success` · `warning` · `danger`: 결과 상태
 * - 누르는 동작이 필요하면 Chip 을 쓴다
 */
export function Badge({ tone, className, ...props }: BadgeProps) {
  return <span {...props} className={cn(badgeVariants({ tone }), className)} />
}
