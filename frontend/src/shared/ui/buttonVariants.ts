import { cva } from 'class-variance-authority'

// Figma Button 42:48 — Variant × Size. Hover · Disabled 는 실제 상태로 표현한다.
// hover 는 `not-disabled:` 로 건다. `enabled:` 는 <a> 에 맞지 않아 링크 hover 가 빠진다.
// 페이지 이동 링크를 버튼 모양으로 보여줄 때도 쓴다: `<Link className={buttonVariants()}>`
export const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-none border border-transparent no-underline transition-colors duration-(--dur-fast) ease-out disabled:cursor-not-allowed disabled:opacity-30',
  {
    variants: {
      variant: {
        primary: 'bg-inverse text-fg-inverse not-disabled:hover:bg-primary-hover',
        secondary: 'border-line-strong bg-transparent text-fg not-disabled:hover:bg-sunken',
        ghost: 'bg-transparent text-fg not-disabled:hover:text-fg-accent',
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
