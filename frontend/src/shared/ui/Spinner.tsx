import { cn } from '../utils/cn'

/**
 * 화면을 기다리는 동안의 회전 표시. 글자는 보이지 않고 화면 낭독기만 `label` 을 읽는다.
 *
 * - 버튼 안 처리 중은 Spinner 대신 Button 문구를 바꾼다
 * - `className` 은 바깥 묶음에 붙는다
 */
export function Spinner({ label, className }: { label: string; className?: string }) {
  return (
    <div
      role="status"
      aria-label={label}
      className={cn('flex items-center justify-center', className)}
    >
      <span
        aria-hidden="true"
        className="size-8 animate-spin rounded-full border-2 border-line border-t-accent"
      />
    </div>
  )
}
