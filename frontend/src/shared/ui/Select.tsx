import { useId, type Ref, type SelectHTMLAttributes } from 'react'
import chevron from '../../assets/figma/select-chevron.svg'
import { cn } from '../utils/cn'

export type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  label: string
  ref?: Ref<HTMLSelectElement>
}

/**
 * 박스형 셀렉트 44px (Figma Select 43:49). 네이티브 `<select>` 라 키보드 · 모바일 선택기가 그대로 동작한다.
 *
 * - 선택지가 6개 이상이거나 공간이 좁을 때 (평소 사이즈, 예산 구간)
 * - 선택지가 적으면 Radio · Chip 이 한눈에 보여서 낫다
 * - 선택지는 `<option>` 을 children 으로 넘긴다
 * - `className` 은 바깥 묶음(라벨 + 셀렉트)에 붙는다
 */
export function Select({ label, id, className, children, ...props }: SelectProps) {
  const generatedId = useId()
  const selectId = id ?? generatedId

  return (
    <div className={cn('flex min-w-0 flex-col gap-2', className)}>
      <label htmlFor={selectId} className="text-ui-field-label text-fg">
        {label}
      </label>
      <div className="relative">
        <select
          {...props}
          id={selectId}
          className="block h-11 w-full cursor-pointer appearance-none rounded-none border border-line bg-surface pr-10 pl-4 text-body-default text-fg disabled:cursor-not-allowed disabled:opacity-30"
        >
          {children}
        </select>
        <img
          src={chevron}
          alt=""
          width={12}
          height={8}
          className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2"
        />
      </div>
    </div>
  )
}
