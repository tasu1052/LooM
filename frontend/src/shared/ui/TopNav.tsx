import type { HTMLAttributes, ReactNode, Ref } from 'react'
import { NavLink } from 'react-router'
import { cn } from '../utils/cn'
import { Brand } from './Brand'

export type TopNavItem = {
  label: string
  to: string
  /** '/' 처럼 하위 경로에서 활성으로 보이면 안 되는 항목 */
  end?: boolean
}

export type TopNavProps = HTMLAttributes<HTMLElement> & {
  items: TopNavItem[]
  /** 오른쪽 자리. 보통 마이페이지로 가는 Avatar 링크 */
  right?: ReactNode
  ref?: Ref<HTMLElement>
}

/**
 * 앱 공통 상단 내비 (Figma TopNav 43:158). 높이 76, 하단 1px 잉크.
 * 왼쪽 로고(홈 링크) · 가운데 메뉴(gap 48, 활성은 굵게 + 2px 인디고 밑줄) · 오른쪽 `right`.
 *
 * - 로그인 후 앱 화면 상단에만 쓴다. 인증 · 온보딩 화면에는 쓰지 않는다
 * - 활성 메뉴는 현재 경로로 정해진다 (NavLink). 직접 넘기지 않는다
 * - 메뉴 항목은 `items` 로 넘긴다. 예: `[{ label: '홈', to: '/', end: true }, { label: '추천', to: '/recommend' }]`
 */
export function TopNav({ items, right, className, ...props }: TopNavProps) {
  return (
    <header
      {...props}
      className={cn(
        'flex h-(--nav-height) items-center border-b border-line-strong bg-page px-14 max-md:px-4 max-sm:h-auto max-sm:flex-wrap',
        className,
      )}
    >
      <div className="flex h-full min-w-0 flex-1 items-center max-sm:h-14 max-sm:min-w-24">
        <Brand />
      </div>
      <nav aria-label="주요 메뉴" className="flex h-full shrink-0 gap-12 max-md:gap-3 max-sm:order-last max-sm:h-12 max-sm:basis-full max-sm:justify-center max-sm:gap-8">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cn(
                'relative flex h-full items-center whitespace-nowrap no-underline',
                isActive
                  ? 'text-ui-nav-active text-fg'
                  : 'text-ui-nav text-fg-secondary hover:text-fg',
              )
            }
          >
            {({ isActive }) => (
              <>
                {item.label}
                {isActive && (
                  <span aria-hidden className="absolute inset-x-0 bottom-1.25 h-0.5 bg-accent" />
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="flex h-full min-w-0 flex-1 items-center justify-end max-sm:h-14">{right}</div>
    </header>
  )
}
