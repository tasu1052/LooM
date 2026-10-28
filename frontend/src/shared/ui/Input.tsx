import { useId, type InputHTMLAttributes, type Ref } from 'react'
import { cn } from '../utils/cn'

export type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string
  /** 조건이 맞지 않을 때만 넘긴다. 있으면 밑줄이 danger 로 바뀌고 아래에 문구가 보인다 */
  error?: string
  ref?: Ref<HTMLInputElement>
}

/**
 * 밑줄형 글자 입력 (Figma Input 43:18). 이메일 · 비밀번호 · 닉네임 · 인증번호 등 글자 입력 전부.
 *
 * - 상태: 비었을 때 회색 밑줄 → 입력되면 잉크 → 포커스 인디고 → `error` 가 있으면 danger
 * - 오류 문구는 조건이 틀렸을 때만 넘긴다. 입력 오류를 Toast 로 알리지 않는다
 * - 키 · 몸무게처럼 숫자 + 단위는 MeasureInput
 * - `className` 은 바깥 묶음(라벨 + 입력 + 문구)에 붙는다. 나머지 속성은 `<input>` 으로 간다
 */
export function Input({ label, error, id, className, placeholder, ...props }: InputProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const errorId = `${inputId}-error`

  return (
    <div className={cn('flex min-w-0 flex-col gap-2', className)}>
      <label htmlFor={inputId} className="text-ui-field-label text-fg">
        {label}
      </label>
      <input
        {...props}
        id={inputId}
        // 빈 입력과 입력됨을 :placeholder-shown 으로 구분한다
        placeholder={placeholder ?? ' '}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : props['aria-describedby']}
        className={cn(
          'block h-12 w-full min-w-0 rounded-none border-0 border-b bg-transparent p-0 text-body-default text-fg outline-none transition-colors duration-(--dur-fast) ease-out placeholder:text-fg-disabled disabled:cursor-not-allowed disabled:opacity-30',
          error
            ? 'border-danger'
            : 'border-line not-placeholder-shown:border-line-strong focus:border-accent',
        )}
      />
      {error && (
        <p id={errorId} className="text-body-caption text-danger">
          {error}
        </p>
      )}
    </div>
  )
}
