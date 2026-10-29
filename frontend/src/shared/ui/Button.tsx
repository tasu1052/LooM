import { cva, type VariantProps } from 'class-variance-authority'
import type { ButtonHTMLAttributes, Ref } from 'react'
import { cn } from '../utils/cn'

// Figma Button 42:48 — Variant × Size. Hover · Disabled 는 실제 상태로 표현한다.
const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-none border border-transparent transition-colors duration-(--dur-fast) ease-out disabled:cursor-not-allowed disabled:opacity-30',
  {
    variants: {
      variant: {
        primary: 'bg-inverse text-fg-inverse enabled:hover:bg-primary-hover',
        secondary: 'border-line-strong bg-transparent text-fg enabled:hover:bg-sunken',
        ghost: 'bg-transparent text-fg enabled:hover:text-fg-accent',
      },
      size: {
        lg: 'h-13 px-8 text-ui-button',
        md: 'h-11 px-6 text-ui-button-small',
      },
      fullWidth: { true: 'w-full' },
    },
    defaultVariants: { variant: 'primary', size: 'lg' },
  },
)

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants> & { ref?: Ref<HTMLButtonElement> }

/**
 * 누르면 무언가를 실행하는 버튼. 페이지 이동은 Button 이 아니라 `<Link>` 를 쓴다.
 *
 * - `primary`: 화면의 주 행동 하나 (로그인, 다음, 저장). 한 영역에 하나만
 * - `secondary`: 주 행동 옆의 보조 행동 (취소, 이전)
 * - `ghost`: 목록 · 카드 안의 가벼운 행동, 텍스트 버튼
 * - `size="lg"`(52): 폼 제출 · 화면 하단 주 행동. `size="md"`(44): 카드 · 패널 · 다이얼로그 안
 * - `fullWidth`: 폼 너비에 맞출 때
 */
export function Button({
  variant,
  size,
  fullWidth,
  className,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      className={cn(buttonVariants({ variant, size, fullWidth }), className)}
    />
  )
}
