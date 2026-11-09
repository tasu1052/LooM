import { clearDisplayName } from './displayName'
import { ACCESS_SESSION_STORAGE_KEY, ONBOARDING_DRAFT_STORAGE_KEY } from './storageKeys'

export type LoginSession = {
  accessToken: string
  expiresIn: number
  onboardingCompleted: boolean
}

export type SessionState = {
  status: 'anonymous' | 'checking' | 'authenticated' | 'error'
  accessToken: string | null
  expiresAt: number | null
  onboardingCompleted: boolean
  error: string | null
}

const STORAGE_KEY = ACCESS_SESSION_STORAGE_KEY
const anonymous: SessionState = {
  status: 'anonymous',
  accessToken: null,
  expiresAt: null,
  onboardingCompleted: false,
  error: null,
}

function restoreSession(): SessionState {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...anonymous, status: 'checking' }
    const value: unknown = JSON.parse(raw)
    if (
      typeof value === 'object' &&
      value !== null &&
      'accessToken' in value &&
      typeof value.accessToken === 'string' &&
      value.accessToken.trim() &&
      'expiresAt' in value &&
      typeof value.expiresAt === 'number' &&
      Number.isFinite(value.expiresAt) &&
      value.expiresAt > Date.now()
    ) {
      return {
        ...anonymous,
        status: 'checking',
        accessToken: value.accessToken,
        expiresAt: value.expiresAt,
      }
    }
    sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // 저장소가 차단되거나 값이 손상되면 메모리 세션으로 계속 동작한다.
  }
  return { ...anonymous, status: 'checking' }
}

let state = restoreSession()
let generation = 0
const listeners = new Set<() => void>()

function publish(next: SessionState) {
  state = next
  for (const listener of listeners) listener()
}

function persist(next: SessionState) {
  try {
    if (next.accessToken) {
      sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ accessToken: next.accessToken, expiresAt: next.expiresAt }),
      )
    } else {
      sessionStorage.removeItem(STORAGE_KEY)
    }
  } catch {
    // 브라우저 저장소 실패가 로그인 자체를 막지는 않도록 한다.
  }
}

function clearOnboardingDraft() {
  try {
    sessionStorage.removeItem(ONBOARDING_DRAFT_STORAGE_KEY)
  } catch {
    // 저장소가 차단되면 메모리 초안만 새로 시작하도록 한다.
  }
}

export const session = {
  getSnapshot: () => state,
  getGeneration: () => generation,
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
  signIn(value: LoginSession) {
    if (!value.accessToken.trim() || !Number.isFinite(value.expiresIn) || value.expiresIn <= 0) {
      throw new Error('로그인 응답을 확인해주세요.')
    }
    generation++
    const next: SessionState = {
      status: 'authenticated',
      accessToken: value.accessToken,
      expiresAt: Date.now() + value.expiresIn * 1000,
      onboardingCompleted: value.onboardingCompleted,
      error: null,
    }
    clearOnboardingDraft()
    clearDisplayName()
    persist(next)
    publish(next)
  },
  signOut() {
    generation++
    clearOnboardingDraft()
    clearDisplayName()
    persist(anonymous)
    publish(anonymous)
  },
  refresh(value: LoginSession, expectedGeneration: number) {
    if (generation !== expectedGeneration) return false
    if (
      !value.accessToken.trim() ||
      !Number.isFinite(value.expiresIn) ||
      value.expiresIn <= 0 ||
      typeof value.onboardingCompleted !== 'boolean'
    )
      throw new Error('재발급 응답을 확인해주세요.')
    const next: SessionState = {
      status: 'authenticated',
      accessToken: value.accessToken,
      expiresAt: Date.now() + value.expiresIn * 1000,
      onboardingCompleted: value.onboardingCompleted,
      error: null,
    }
    persist(next)
    publish(next)
    return true
  },
  verify(token: string, onboardingCompleted: boolean) {
    if (state.accessToken !== token) return
    publish({ ...state, status: 'authenticated', onboardingCompleted, error: null })
  },
  requireOnboarding(token: string) {
    if (state.accessToken !== token) return
    publish({ ...state, status: 'authenticated', onboardingCompleted: false, error: null })
  },
  verificationFailed(token: string) {
    if (state.accessToken !== token || state.status !== 'checking') return
    publish({
      ...state,
      status: 'error',
      error: '로그인 정보를 확인하지 못했어요. 다시 시도해주세요.',
    })
  },
  retryVerification() {
    if (state.status !== 'error') return
    publish({ ...state, status: 'checking', error: null })
  },
}
