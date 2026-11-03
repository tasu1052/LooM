import { session } from '../auth/session'
import { ApiError } from './apiError'

type ApiRequestOptions = RequestInit & {
  auth?: boolean
  json?: unknown
  signOutOnUnauthorized?: boolean
}
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')
const configuredTimeout = Number(import.meta.env.VITE_API_TIMEOUT_MS)
const REQUEST_TIMEOUT_MS =
  Number.isFinite(configuredTimeout) && configuredTimeout > 0 ? configuredTimeout : 10_000

export async function apiRequest<T = void>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  if (!path.startsWith('/') || path.startsWith('//'))
    throw new Error('API 경로는 /로 시작해야 합니다.')
  const { auth = true, json, signal, signOutOnUnauthorized = true, ...init } = options
  const current = session.getSnapshot()
  const token = auth ? current.accessToken : null
  if (auth && (!token || !current.expiresAt || current.expiresAt <= Date.now())) {
    session.signOut()
    throw new ApiError(401, { error: { code: 'UNAUTHORIZED', message: '다시 로그인해주세요.' } })
  }
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (json !== undefined) headers.set('Content-Type', 'application/json')
  const timeoutSignal = AbortSignal.timeout(REQUEST_TIMEOUT_MS)
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
    body: json !== undefined ? JSON.stringify(json) : init.body,
    signal: signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal,
  })
  if (response.status === 204) return undefined as T
  const payload: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const error = new ApiError(response.status, payload)
    // 이전 계정 요청의 늦은 응답으로 새 로그인 세션을 지우지 않는다.
    if (auth && token && session.getSnapshot().accessToken === token) {
      if (error.status === 401 && signOutOnUnauthorized) session.signOut()
      if (error.status === 403 && error.code === 'ONBOARDING_REQUIRED')
        session.requireOnboarding(token)
    }
    throw error
  }
  if (typeof payload !== 'object' || payload === null || !('data' in payload)) {
    throw new Error('서버 응답 형식을 확인해주세요.')
  }
  return payload.data as T
}
