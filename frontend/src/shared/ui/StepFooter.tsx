import type { ReactNode } from 'react'
import { Button } from './Button'

export type StepFooterProps = {
  /** 왼쪽 이전 버튼. 없으면 자리만 비워 둔다 */
  onBack?: () => void
  backDisabled?: boolean
  /** 가운데 상태 문구 (모바일에서만 보인다) */
  status?: ReactNode
  /** 오른쪽 주 행동 문구. 없으면 자리만 비워 둔다 */
  nextLabel?: string
  nextDisabled?: boolean
  /** 폼 안에서는 submit 으로 쓴다 */
  nextType?: 'button' | 'submit'
  onNext?: () => void
  /** 버튼 줄 위에 보여줄 안내 */
  notice?: ReactNode
}

/**
 * 단계 화면의 하단 버튼 줄. 어느 단계든 [이전 · 상태 · 다음] 자리가 같다.
 *
 * - 모바일: 화면 아래에 고정되고 좌우 끝까지 찬다. 본문 여백(px-6 · sm:px-10) 안에서 쓴다
 * - 큰 화면: 본문 맨 아래에 놓인다
 */
export function StepFooter({
  onBack,
  backDisabled = false,
  status,
  nextLabel,
  nextDisabled = false,
  nextType = 'button',
  onNext,
  notice,
}: StepFooterProps) {
  return (
    <footer className="sticky bottom-0 z-10 -mx-6 mt-auto grid gap-3 border-t border-line-subtle bg-page px-6 py-5 sm:-mx-10 sm:px-10 lg:static lg:mx-0 lg:px-0 lg:pt-6 lg:pb-0">
      {notice}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div>
          {onBack && (
            <Button variant="ghost" size="md" onClick={onBack} disabled={backDisabled}>
              이전
            </Button>
          )}
        </div>
        <div className="text-body-small text-fg-muted lg:hidden">{status}</div>
        <div className="col-start-3 justify-self-end">
          {nextLabel && (
            <Button type={nextType} size="md" disabled={nextDisabled} onClick={onNext}>
              {nextLabel}
            </Button>
          )}
        </div>
      </div>
    </footer>
  )
}
