import type { InputHTMLAttributes, Ref } from 'react'
import check from '../../assets/figma/checkbox-check.svg'
import { cn } from '../utils/cn'

export type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  label: string
  ref?: Ref<HTMLInputElement>
}

/**
 * 16px 사각 체크박스 (Figma Checkbox 43:28). 체크되면 잉크로 채워진다. 네이티브 input 을 그대로 쓴다.
 *
 * - 서로 독립된 예/아니오 여러 개 (약관 동의, 로그인 유지)
 * - 하나만 고르는 선택지는 Radio, 누르는 즉시 적용되는 설정은 Switch
 * - `className` 은 바깥 라벨에 붙는다
 */
export function Checkbox({ label, className, ...props }: CheckboxProps) {
  return (
    <label
      className={cn(
        'inline-flex cursor-pointer items-center gap-2 text-body-caption text-fg-secondary has-disabled:cursor-not-allowed has-disabled:opacity-30',
        className,
      )}
    >
      <span className="relative inline-flex size-4 shrink-0 items-center justify-center">
        <input
          {...props}
          type="checkbox"
          className="peer absolute inset-0 m-0 size-4 cursor-[inherit] appearance-none rounded-none border border-line bg-surface checked:border-line-strong checked:bg-inverse"
        />
        <img
          src={check}
          alt=""
          width={10}
          height={8}
          className="pointer-events-none relative hidden peer-checked:block"
        />
      </span>
      <span>{label}</span>
    </label>
  )
}
