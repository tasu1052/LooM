import { cva } from 'class-variance-authority'

export type TabSize = 'lg' | 'md' | 'sm'

// Figma Tab 43:74 — Size × Active. 비활성도 투명 밑줄을 두어 전환할 때 높이가 흔들리지 않게 한다.
export const tabVariants = cva(
  'inline-flex shrink-0 items-end whitespace-nowrap border-0 border-b-2 bg-transparent px-0 transition-colors duration-(--dur-fast) ease-out disabled:cursor-not-allowed disabled:opacity-30',
  {
    variants: {
      size: { lg: 'gap-2 pb-3', md: 'gap-2 pb-3', sm: 'gap-1 pb-2.5' },
      active: {
        true: 'border-line-strong text-fg',
        false: 'border-transparent text-fg-muted enabled:hover:text-fg-secondary',
      },
    },
    compoundVariants: [
      { size: 'lg', active: true, class: 'text-heading-panel' },
      { size: 'lg', active: false, class: 'text-ui-tab-large' },
      { size: 'md', active: true, class: 'text-heading-tab' },
      { size: 'md', active: false, class: 'text-ui-tab-medium' },
      { size: 'sm', active: true, class: 'text-ui-nav-active' },
      { size: 'sm', active: false, class: 'text-ui-nav' },
    ],
    defaultVariants: { size: 'lg', active: false },
  },
)

/**
 * 다른 페이지로 이동하는 탭(로그인 | 회원가입 등)에 Tab 과 같은 모양을 입힌다.
 * 예: `<Link to="/signup" className={tabClassName({ size: 'md' })}>회원가입</Link>`
 */
export function tabClassName({
  size = 'lg',
  active = false,
}: {
  size?: TabSize
  active?: boolean
}) {
  return tabVariants({ size, active })
}
