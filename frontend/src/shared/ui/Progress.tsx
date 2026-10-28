import type { HTMLAttributes, Ref } from 'react'
import { cn } from '../utils/cn'

export type ProgressProps = HTMLAttributes<HTMLDivElement> & {
  /** 지금 단계. 1부터 센다 */
  step: number
  /** 전체 단계 수 */
  total: number
  /** 스크린리더용 이름. 예: '온보딩 진행' */
  'aria-label': string
  ref?: Ref<HTMLDivElement>
}

/**
 * 단계 수만큼 나뉜 진행선 (Figma Progress 43:111). 지난 · 지금 단계는 2px 인디고, 남은 단계는 2px 점선.
 *
 * - 온보딩처럼 단계 이름보다 "몇 번째인지"가 중요한 흐름
 * - 단계 이름을 보여 줘야 하면 Stepper. 같은 흐름에서 둘을 같이 쓰면 단계 수를 맞춘다
 * - 너비는 부모를 따른다. 조각 사이 간격 8
 */
export function Progress({ step, total, className, ...props }: ProgressProps) {
  return (
    <div
      {...props}
      role="progressbar"
      aria-valuemin={1}
      aria-valuemax={total}
      aria-valuenow={step}
      aria-valuetext={`${total}단계 중 ${step}단계`}
      className={cn('flex h-2.5 items-start gap-2 pt-0.75', className)}
    >
      {Array.from({ length: total }, (_, index) => (
        <span
          key={index}
          className={cn(
            'flex-1 border-0 border-t-2',
            index < step ? 'border-solid border-accent' : 'border-dashed border-line',
          )}
        />
      ))}
    </div>
  )
}
