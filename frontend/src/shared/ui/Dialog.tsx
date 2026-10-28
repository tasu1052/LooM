import { useEffect, useId, useRef, type ReactNode } from 'react'
import { cn } from '../utils/cn'

export type DialogProps = {
  open: boolean
  /** ESC · 바깥(스크림) 클릭 · 닫기 버튼에서 불린다. 부모가 open 을 false 로 바꾼다 */
  onClose: () => void
  title: string
  /** 본문 */
  children?: ReactNode
  /** 오른쪽 아래 버튼들. 보통 `<Button variant="secondary" size="md">` + `<Button size="md">` */
  actions?: ReactNode
  className?: string
}

/**
 * 사용자가 결정해야 다음으로 갈 수 있을 때 띄우는 모달 (Figma Dialog 46:126). 폭 440, 스크림 잉크 48%.
 *
 * - 삭제 확인, 로그아웃, 카메라 권한 요청처럼 답이 필요한 질문
 * - 단순 알림은 Toast. 화면을 막지 않아도 되는 정보는 화면 안에 둔다
 * - 네이티브 `<dialog>` 라 포커스가 안에 갇히고, ESC 로 닫히고, 닫히면 열기 전 위치로 포커스가 돌아간다
 * - 버튼은 [취소(Secondary) · 확인(Primary)] 순서, 둘 다 `size="md"`
 */
export function Dialog({ open, onClose, title, children, actions, className }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const openerRef = useRef<HTMLElement | null>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      // 닫힐 때 돌아갈 곳. 브라우저 기본 복귀가 React 상태로 닫을 때 동작하지 않아 직접 기억한다
      openerRef.current = document.activeElement as HTMLElement | null
      dialog.showModal()
    }
    if (!open && dialog.open) {
      dialog.close()
      openerRef.current?.focus()
      openerRef.current = null
    }
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      // ESC: 브라우저가 바로 닫지 않게 막고 부모 상태로 닫는다
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      // 스크림(dialog 바깥 영역) 클릭
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
      className={cn(
        'm-auto w-110 max-w-[calc(100vw-2rem)] border-0 bg-surface p-0 text-fg shadow-overlay backdrop:bg-inverse/48 open:animate-fade-up',
        className,
      )}
    >
      <div className="flex flex-col gap-3 px-7 pt-7 pb-6">
        <h2 id={titleId} className="text-heading-tab text-fg">
          {title}
        </h2>
        {children && <div className="text-body-default text-fg-secondary">{children}</div>}
        {actions && <div className="flex justify-end gap-2 pt-3">{actions}</div>}
      </div>
    </dialog>
  )
}
