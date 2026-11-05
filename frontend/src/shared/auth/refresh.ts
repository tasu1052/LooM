import { session, type LoginSession } from './session'

const base = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')
let pending: Promise<boolean> | null = null

export function refreshSession(): Promise<boolean> {
  if (pending) return pending
  const generation = session.getGeneration()
  const run = async () => {
    if (session.getGeneration() !== generation) return false
    try {
      const response = await fetch(`${base}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { Accept: 'application/json', 'X-Loom-Client': 'web' },
        signal: AbortSignal.timeout(10_000),
      })
      if (!response.ok) throw new Error('refresh failed')
      const payload: unknown = await response.json()
      if (
        typeof payload !== 'object' ||
        payload === null ||
        !('data' in payload) ||
        typeof payload.data !== 'object' ||
        payload.data === null
      )
        throw new Error('invalid refresh response')
      const value = payload.data as Partial<LoginSession>
      if (
        typeof value.accessToken !== 'string' ||
        typeof value.expiresIn !== 'number' ||
        typeof value.onboardingCompleted !== 'boolean'
      )
        throw new Error('invalid refresh response')
      return session.refresh(value as LoginSession, generation)
    } catch {
      if (session.getGeneration() === generation) session.signOut()
      return false
    }
  }
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined
  pending = (locks ? locks.request('loom-refresh', run) : run()).finally(() => {
    pending = null
  })
  return pending
}
