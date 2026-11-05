import { useEffect, type ReactNode } from 'react'
import { getCurrentUser } from '../../features/auth/api'
import { session } from '../../shared/auth/session'
import { useSession } from '../../shared/auth/useSession'
import { refreshSession } from '../../shared/auth/refresh'

export function AuthProvider({ children }: { children: ReactNode }) {
  const { status, accessToken, expiresAt } = useSession()

  useEffect(() => {
    if (status === 'checking' && !accessToken) void refreshSession()
  }, [status, accessToken])

  useEffect(() => {
    if (status !== 'checking' || !accessToken) return
    const controller = new AbortController()
    getCurrentUser(controller.signal)
      .then((user) => {
        if (!controller.signal.aborted) session.verify(accessToken, user.onboardingCompleted)
      })
      .catch(() => {
        if (!controller.signal.aborted) session.verificationFailed(accessToken)
      })
    return () => controller.abort()
  }, [status, accessToken])

  useEffect(() => {
    if (!accessToken || !expiresAt) return
    const refresh = () => {
      if (session.getSnapshot().accessToken === accessToken && expiresAt - 60_000 <= Date.now())
        void refreshSession()
    }
    const timer = window.setTimeout(refresh, Math.max(0, expiresAt - Date.now() - 60_000))
    window.addEventListener('focus', refresh)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [accessToken, expiresAt])

  return children
}
