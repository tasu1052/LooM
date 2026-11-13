import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type ReactNode,
} from 'react'
import { cn } from '../utils/cn'
import { ToastContext, type ToastOptions } from './toastContext'

export type ToastProps = HTMLAttributes<HTMLDivElement> & {
  message: string
  action?: ToastOptions['action']
}

/**
 * 끝난 일을 잠깐 알리는 검정 토스트 (Figma Toast 46:117). 220ms 아래에서 위로 나타난다.
 *
 * - 저장 · 담기 같은 결과 알림 (옷장에 담았어요). 화면을 막지 않는다
 * - 행동은 1개까지 (옷장 보기, 되돌리기)
 * - 입력 오류는 Input 의 error, 결정이 필요하면 Dialog
 * - 보통 직접 렌더하지 않고 `useToast()` 로 띄운다
 */
export function Toast({ message, action, className, ...props }: ToastProps) {
  return (
    <div
      {...props}
      className={cn(
        // 좁은 화면에선 문구를 줄바꿈 — 화면 밖으로 넘치지 않게 (S15P31A104-179)
        'flex max-w-[calc(100vw-32px)] animate-fade-up items-center gap-5 bg-inverse py-3 pr-4 pl-4.5 shadow-overlay',
        className,
      )}
    >
      <span className="flex items-center gap-2.5">
        <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-accent-on-dark" />
        <span className="text-body-small text-fg-inverse">{message}</span>
      </span>
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className="shrink-0 whitespace-nowrap border-0 bg-transparent p-0 text-ui-link text-fg-inverse underline-offset-4 hover:underline"
        >
          {action.label}
        </button>
      )}
    </div>
  )
}

type ActiveToast = ToastOptions & { id: number }

/**
 * `useToast()` 를 쓸 수 있게 앱을 감싼다. 토스트는 한 번에 하나, 화면 아래 가운데에 뜬다.
 * 새 토스트가 오면 이전 것을 바꾼다.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ActiveToast | null>(null)
  const nextId = useRef(0)

  const show = useCallback((options: ToastOptions) => {
    nextId.current += 1
    setToast({ ...options, id: nextId.current })
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), toast.duration ?? 3000)
    return () => window.clearTimeout(timer)
  }, [toast])

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-10 z-50 flex justify-center px-4"
      >
        {toast && (
          <Toast
            key={toast.id}
            className="pointer-events-auto"
            message={toast.message}
            action={
              toast.action && {
                label: toast.action.label,
                onClick: () => {
                  toast.action?.onClick()
                  setToast(null)
                },
              }
            }
          />
        )}
      </div>
    </ToastContext.Provider>
  )
}
