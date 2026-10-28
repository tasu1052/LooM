import { createContext, useContext } from 'react'

export type ToastOptions = {
  message: string
  /** 토스트 오른쪽 행동 1개 (예: 옷장 보기). 누르면 토스트도 닫힌다 */
  action?: { label: string; onClick: () => void }
  /** 보이는 시간(ms). 기본 3000 */
  duration?: number
}

export const ToastContext = createContext<((options: ToastOptions) => void) | null>(null)

/** `const showToast = useToast(); showToast({ message: '옷장에 담았어요' })`. ToastProvider 안에서만 쓴다. */
export function useToast() {
  const show = useContext(ToastContext)
  if (!show) throw new Error('useToast 는 ToastProvider 안에서만 쓸 수 있어요')
  return show
}
