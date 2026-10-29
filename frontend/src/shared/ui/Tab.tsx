import type { ButtonHTMLAttributes, HTMLAttributes, KeyboardEvent, ReactNode, Ref } from 'react'
import { cn } from '../utils/cn'
import { tabVariants, type TabSize } from './tabVariants'

function TabCount({ size, children }: { size: TabSize; children: ReactNode }) {
  // Large 는 Bodoni 이탤릭 숫자, Medium · Small 은 Mono
  return size === 'lg' ? (
    <span className="font-display text-display-subtitle italic">{children}</span>
  ) : (
    <span className="font-mono text-label-mono uppercase">{children}</span>
  )
}

export type TabProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'role' | 'aria-selected'> & {
  size?: TabSize
  active?: boolean
  /** 탭 옆 개수. 없으면 숨긴다 */
  count?: ReactNode
  ref?: Ref<HTMLButtonElement>
}

/**
 * 같은 화면 안에서 내용을 바꾸는 탭 (Figma Tab 43:74). 활성은 굵게 + 2px 잉크 밑줄.
 *
 * - `size="lg"`: 페이지 탭 (옷장 | 내 코디). 개수는 Bodoni 이탤릭
 * - `size="md"`: 로그인 | 회원가입
 * - `size="sm"`: 카드 목록 위 서브탭 (단품 | 세트)
 * - 반드시 TabList 안에 둔다. 다른 페이지로 이동하는 탭은 `<Link className={tabClassName(...)}>`
 * - 선택 상태는 부모가 가진다 (`active` + `onClick`). 패널과는 `aria-controls` 로 잇는다
 */
export function Tab({
  size = 'lg',
  active = false,
  count,
  className,
  children,
  ...props
}: TabProps) {
  return (
    <button
      {...props}
      type="button"
      role="tab"
      aria-selected={active}
      tabIndex={active ? 0 : -1}
      className={cn(tabVariants({ size, active }), className)}
    >
      <span>{children}</span>
      {count !== undefined && <TabCount size={size}>{count}</TabCount>}
    </button>
  )
}

export type TabListProps = HTMLAttributes<HTMLDivElement> & {
  /** 탭 묶음의 이름 (스크린리더용) */
  'aria-label': string
  ref?: Ref<HTMLDivElement>
}

/** Tab 묶음. ← → 키로 탭 사이를 옮겨 다닌다 (Home · End 로 처음 · 끝). */
export function TabList({ className, onKeyDown, ...props }: TabListProps) {
  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    onKeyDown?.(event)
    const tabs = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]:not(:disabled)'),
    )
    const index = tabs.indexOf(document.activeElement as HTMLButtonElement)
    if (index < 0) return
    const next = {
      ArrowRight: tabs[(index + 1) % tabs.length],
      ArrowLeft: tabs[(index - 1 + tabs.length) % tabs.length],
      Home: tabs[0],
      End: tabs[tabs.length - 1],
    }[event.key]
    if (!next) return
    event.preventDefault()
    next.focus()
    next.click()
  }

  return (
    <div
      {...props}
      role="tablist"
      onKeyDown={handleKeyDown}
      className={cn('flex items-end gap-6', className)}
    />
  )
}
