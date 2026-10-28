import {
  cloneElement,
  useId,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactElement,
} from 'react'
import { cn } from '../utils/cn'

export type TooltipProps = {
  /** 말풍선 문구 */
  text: string
  /** 설명을 붙일 요소 하나 (버튼 · 링크 등 포커스 가능한 요소) */
  children: ReactElement<HTMLAttributes<HTMLElement>>
  placement?: 'top' | 'bottom'
  className?: string
}

/**
 * 짧은 보충 설명 말풍선 (Figma Tooltip 46:123). 1px 잉크 보더 + 그림자.
 * 마우스를 올리거나 키보드로 포커스하면 보이고, ESC 로 닫힌다.
 *
 * - 아이콘 버튼 · 짧은 라벨의 보충 설명 (카메라 영역으로 끌어와 입어보세요)
 * - 꼭 알아야 하는 정보는 Tooltip 에 숨기지 않고 화면에 쓴다
 * - 아이콘만 있는 버튼은 Tooltip 과 별개로 `aria-label` 을 준다
 */
export function Tooltip({ text, children, placement = 'top', className }: TooltipProps) {
  const [visible, setVisible] = useState(false)
  const tooltipId = useId()

  const show = () => setVisible(true)
  const hide = () => setVisible(false)

  return (
    <span
      className="relative inline-flex"
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
      onKeyDown={(event: KeyboardEvent) => {
        if (event.key === 'Escape') hide()
      }}
    >
      {cloneElement(children, { 'aria-describedby': tooltipId })}
      <span
        id={tooltipId}
        role="tooltip"
        hidden={!visible}
        className={cn(
          'pointer-events-none absolute left-1/2 z-40 -translate-x-1/2 whitespace-nowrap border border-line-strong bg-surface px-2.5 py-1.5 text-body-caption text-fg shadow-pop',
          placement === 'top' ? 'bottom-full mb-2' : 'top-full mt-2',
          className,
        )}
      >
        {text}
      </span>
    </span>
  )
}
