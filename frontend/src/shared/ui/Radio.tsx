import type { InputHTMLAttributes, Ref } from 'react'
import { cn } from '../utils/cn'

export type RadioProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  label: string
  ref?: Ref<HTMLInputElement>
}

/**
 * 18px 원형 라디오 (Figma Radio 43:37). 같은 `name` 끼리 하나만 선택된다. 네이티브 input 을 그대로 쓴다.
 *
 * - 하나만 고르는 2~5개 선택지. 6개 이상이거나 공간이 좁으면 Select
 * - 큰 버튼 모양의 단일 선택(성별 · 연령대)은 Chip `size="lg"`
 * - 묶음은 `<fieldset>` + `<legend>` 로 감싼다
 */
export function Radio({ label, className, ...props }: RadioProps) {
  return (
    <label
      className={cn(
        'inline-flex cursor-pointer items-center gap-2 text-body-small text-fg has-disabled:cursor-not-allowed has-disabled:opacity-30',
        className,
      )}
    >
      <span className="relative inline-flex size-4.5 shrink-0 items-center justify-center">
        <input
          {...props}
          type="radio"
          className="peer absolute inset-0 m-0 size-4.5 cursor-[inherit] appearance-none rounded-full border border-line bg-surface checked:border-line-strong"
        />
        <span className="pointer-events-none relative hidden size-2 rounded-full bg-inverse peer-checked:block" />
      </span>
      <span>{label}</span>
    </label>
  )
}
