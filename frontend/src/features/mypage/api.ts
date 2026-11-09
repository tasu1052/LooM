import { apiRequest } from '../../shared/api/client'
import { ApiError } from '../../shared/api/apiError'
import { session } from '../../shared/auth/session'
import type { ProfileUpdate, UserProfile } from './types'

export async function getProfile(signal?: AbortSignal) {
  const result = await apiRequest<UserProfile>('/users', { signal })
  if (
    !result ||
    typeof result.email !== 'string' ||
    typeof result.username !== 'string' ||
    !result.information ||
    typeof result.information !== 'object' ||
    (result.styles != null &&
      (typeof result.styles !== 'object' || Array.isArray(result.styles))) ||
    !Array.isArray(result.situations) ||
    typeof result.onboardingCompleted !== 'boolean'
  ) {
    throw new Error('내 정보 응답 형식을 확인해주세요.')
  }
  return result
}

export async function updateProfile(input: ProfileUpdate) {
  await apiRequest('/users', { method: 'PATCH', json: input })
}

// USER-05. refresh 쿠키 삭제 응답을 교차 출처(운영)에서 받으려면 credentials 가 필요하다.
export async function withdraw() {
  await apiRequest('/users', { method: 'DELETE', credentials: 'include' })
  session.signOut()
}

export class CurrentPasswordMismatchError extends Error {}
export class SessionCheckError extends Error {}

export async function changePassword(currentPassword: string, newPassword: string) {
  const token = session.getSnapshot().accessToken
  try {
    await apiRequest('/users/password', {
      method: 'PUT',
      json: { currentPassword, newPassword },
      signOutOnUnauthorized: false,
    })
  } catch (error) {
    if (
      !(error instanceof ApiError) ||
      error.status !== 401 ||
      !token ||
      session.getSnapshot().accessToken !== token
    )
      throw error
    try {
      const currentUser = await apiRequest<unknown>('/users')
      if (
        typeof currentUser !== 'object' ||
        currentUser === null ||
        !('onboardingCompleted' in currentUser) ||
        typeof currentUser.onboardingCompleted !== 'boolean'
      )
        throw new SessionCheckError()
    } catch (verificationError) {
      if (verificationError instanceof ApiError && verificationError.status === 401)
        throw verificationError
      throw new SessionCheckError()
    }
    if (session.getSnapshot().accessToken !== token) throw error
    throw new CurrentPasswordMismatchError()
  }
}
