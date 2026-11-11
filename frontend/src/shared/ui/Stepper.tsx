import { Fragment, type HTMLAttributes, type Ref } from 'react'
import { cn } from '../utils/cn'

export type StepperProps = HTMLAttributes<HTMLDivElement> & {
  /** 단계 이름. 세트 추천은 2개(상의 · 하의) 또는 3개(+ 아우터) */
  steps: string[]
  /** 지금 단계. 1부터 센다 */
  current: number
  ref?: Ref<HTMLDivElement>
}

const pad = (n: number) => String(n).padStart(2, '0')

/**
 * 단계 이름을 글자로 보여 주는 인라인 스테퍼 (Figma Stepper 43:97). 끝에 `STEP 0n / 0N`.
 *
 * - 단계별 세트 추천처럼 단계 이름이 의미 있는 흐름
 * - 지난 단계 흐린 글자 + ✓, 지금 단계 굵게, 다음 단계 비활성 글자
 * - 연결선: 지난 구간 인디고 실선, 남은 구간 회색 점선
 * - 이름 없이 진행 정도만 보여 줄 때(온보딩)는 Progress
 */
export function Stepper({ steps, current, className, ...props }: StepperProps) {
  return (
    <div {...props} className={cn('flex flex-wrap items-center gap-3', className)}>
      <ol className="m-0 flex list-none flex-wrap items-center gap-3 p-0">
        {steps.map((step, index) => {
          const number = index + 1
          const isDone = number < current
          const isCurrent = number === current
          return (
            <Fragment key={step}>
              {index > 0 && (
                <li
                  aria-hidden
                  className={cn(
                    'w-6 shrink-0 border-0 border-t-2',
                    number <= current ? 'border-solid border-accent' : 'border-dashed border-line',
                  )}
                />
              )}
              <li
                aria-current={isCurrent ? 'step' : undefined}
                className={cn(
                  'shrink-0 whitespace-nowrap',
                  isCurrent && 'text-ui-nav-active text-fg',
                  isDone && 'text-ui-nav text-fg-muted',
                  !isDone && !isCurrent && 'text-ui-nav text-fg-disabled',
                )}
              >
                {step}
                {isDone && (
                  <>
                    {' ✓'}
                    <span className="sr-only">완료</span>
                  </>
                )}
              </li>
            </Fragment>
          )
        })}
      </ol>
      <span className="shrink-0 whitespace-nowrap font-mono text-label-mono uppercase text-fg-accent">
        Step {pad(current)} / {pad(steps.length)}
      </span>
    </div>
  )
}
