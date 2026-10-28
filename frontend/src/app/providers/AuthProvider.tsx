import { useEffect, type ReactNode } from 'react'
import { getCurrentUser } from '../../features/auth/api'
import { session } from '../../shared/auth/session'
import { useSession } from '../../shared/auth/useSession'

export function AuthProvider({ children }: { children: ReactNode }) {
  const { status, accessToken, expiresAt } = useSession()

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
    const expire = () => {
      if (session.getSnapshot().accessToken === accessToken && expiresAt <= Date.now())
        session.signOut()
    }
    const timer = window.setTimeout(expire, Math.max(0, expiresAt - Date.now()))
    window.addEventListener('focus', expire)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', expire)
    }
  }, [accessToken, expiresAt])

  return children
}
