import type { ButtonHTMLAttributes, Ref } from 'react'
import { cn } from '../utils/cn'

export type SwitchProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'role' | 'aria-checked' | 'onChange'
> & {
  label: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  ref?: Ref<HTMLButtonElement>
}

/**
 * 켜기/끄기 스위치 (Figma Switch 43:47). 트랙만 원형이다.
 *
 * - 누르는 즉시 적용되는 설정 (착장 미리보기 저장, 알림 받기)
 * - 폼을 제출해야 적용되는 값이면 Checkbox
 * - 상태는 부모가 가진다 (`checked` + `onCheckedChange`)
 */
export function Switch({
  label,
  checked,
  onCheckedChange,
  className,
  onClick,
  ...props
}: SwitchProps) {
  return (
    <button
      {...props}
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={(event) => {
        onClick?.(event)
        if (!event.defaultPrevented) onCheckedChange(!checked)
      }}
      className={cn(
        'inline-flex items-center gap-2 border-0 bg-transparent p-0 text-body-small text-fg disabled:cursor-not-allowed disabled:opacity-30',
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          'relative h-5 w-9 shrink-0 rounded-full transition-colors duration-(--dur-fast) ease-out',
          checked ? 'bg-inverse' : 'bg-line',
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 left-0.5 size-4 rounded-full bg-surface transition-transform duration-(--dur-fast) ease-out',
            checked && 'translate-x-4',
          )}
        />
      </span>
      <span>{label}</span>
    </button>
  )
}
