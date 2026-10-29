import { useId, type InputHTMLAttributes, type Ref } from 'react'
import { cn } from '../utils/cn'

export type MeasureInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  label: string
  /** 'cm' · 'kg' */
  unit: string
  ref?: Ref<HTMLInputElement>
}

/**
 * 밑줄형 숫자 + 단위 입력 (Figma Measure Input 68:232). 소수 입력 키패드가 뜬다.
 *
 * - 키 · 몸무게처럼 단위가 붙는 숫자. 선택 입력이 기본
 * - `placeholder` 는 예시 값(흐린 글자)으로 보인다. 입력하면 밑줄이 잉크로 바뀐다
 * - 글자 입력은 Input
 * - `className` 은 바깥 묶음에 붙는다
 */
export function MeasureInput({
  label,
  unit,
  id,
  className,
  placeholder,
  inputMode = 'decimal',
  ...props
}: MeasureInputProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId

  return (
    <div className={cn('flex min-w-0 flex-col gap-2', className)}>
      <label htmlFor={inputId} className="text-body-caption text-fg-secondary">
        {label}
      </label>
      <div className="flex h-13 items-center justify-between gap-2 border-b border-line transition-colors duration-(--dur-fast) ease-out focus-within:border-accent has-[input:not(:placeholder-shown)]:border-line-strong has-[input:not(:placeholder-shown)]:focus-within:border-accent">
        <input
          {...props}
          id={inputId}
          type="number"
          inputMode={inputMode}
          step="any"
          placeholder={placeholder ?? ' '}
          className="min-w-0 flex-1 appearance-none rounded-none border-0 bg-transparent p-0 text-body-lead text-fg outline-none placeholder:text-fg-disabled disabled:cursor-not-allowed disabled:opacity-30"
        />
        <span className="shrink-0 text-body-caption text-fg-muted">{unit}</span>
      </div>
    </div>
  )
}
