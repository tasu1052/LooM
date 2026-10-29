import { cva } from 'class-variance-authority'
import type { ButtonHTMLAttributes, Ref } from 'react'
import { cn } from '../utils/cn'

// Figma Chip 42:54 — Selected × Size
const chipVariants = cva(
  'inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-none border transition-colors duration-(--dur-fast) ease-out disabled:cursor-not-allowed disabled:opacity-30',
  {
    variants: {
      selected: {
        true: 'border-line-strong bg-inverse text-fg-inverse',
        false: 'border-line bg-page text-fg enabled:hover:border-line-strong',
      },
      size: {
        md: 'h-8 px-4 text-body-caption',
        lg: 'h-11.5 px-5.5 text-body-default',
      },
    },
    defaultVariants: { selected: false, size: 'md' },
  },
)

export type ChipProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-pressed'> & {
  selected?: boolean
  size?: 'md' | 'lg'
  ref?: Ref<HTMLButtonElement>
}

/**
 * 눌러서 켜고 끄는 선택 칩. 선택되면 잉크로 채워진다.
 *
 * - `size="md"`(32): 필터 · 정렬 · 상황 태그 · 별로예요 이유처럼 여러 개를 고르는 곳
 * - `size="lg"`(46): 성별 · 연령대처럼 큰 단일 선택 옵션
 * - 상태를 보여 주기만 하고 누를 수 없으면 Badge 를 쓴다
 * - 선택 상태는 부모가 가진다 (`selected` + `onClick`)
 */
export function Chip({ selected = false, size, className, type = 'button', ...props }: ChipProps) {
  return (
    <button
      {...props}
      type={type}
      aria-pressed={selected}
      className={cn(chipVariants({ selected, size }), className)}
    />
  )
}
