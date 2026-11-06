import { apiRequest } from '../../shared/api/client'
import type { AgeGroup, Gender } from '../../shared/types/userProfile'
import type { SocialProvider } from './socialLogin'

export type VerificationPurpose = 'SIGNUP' | 'PASSWORD_RESET'

export type LoginResponse = {
  accessToken: string
  expiresIn: number
  onboardingCompleted: boolean
}

export async function requestEmailVerification(email: string, purpose: VerificationPurpose) {
  const result = await apiRequest<{ expiresIn: number }>('/auth/email-verifications', {
    method: 'POST',
    auth: false,
    json: { email, purpose },
  })
  if (!Number.isFinite(result?.expiresIn) || result.expiresIn <= 0) {
    throw new Error('인증 코드 만료 시간을 확인해주세요.')
  }
  return result
}

export async function confirmEmailVerification(
  email: string,
  purpose: VerificationPurpose,
  code: string,
) {
  const result = await apiRequest<{ verificationToken: string; expiresIn: number }>(
    '/auth/email-verifications/confirm',
    {
      method: 'POST',
      auth: false,
      json: { email, purpose, code },
    },
  )
  if (
    typeof result?.verificationToken !== 'string' ||
    !result.verificationToken.trim() ||
    !Number.isInteger(result.expiresIn) ||
    result.expiresIn <= 0
  ) {
    throw new Error('이메일 인증 응답을 확인해주세요.')
  }
  return result
}

export async function signup(input: {
  email: string
  password: string
  username: string
  gender: Gender
  ageGroup: AgeGroup
  termsAgreed: true
  verificationToken: string
}) {
  return apiRequest<{ userId: number }>('/auth/signup', {
    method: 'POST',
    auth: false,
    json: input,
  })
}

export async function login(email: string, password: string, rememberMe: boolean) {
  const result = await apiRequest<LoginResponse>('/auth/login', {
    method: 'POST',
    auth: false,
    credentials: 'include',
    json: { email, password, rememberMe },
  })
  if (
    typeof result?.accessToken !== 'string' ||
    !result.accessToken.trim() ||
    !Number.isFinite(result.expiresIn) ||
    result.expiresIn <= 0 ||
    typeof result.onboardingCompleted !== 'boolean'
  ) {
    throw new Error('로그인 응답을 확인해주세요.')
  }
  return result
}

export type OAuthLoginResult =
  | ({ status: 'LOGIN' } & LoginResponse)
  | {
      status: 'SIGNUP_REQUIRED'
      signupToken: string
      email: string
      suggestedUsername: string | null
    }

// AUTH-08. LOGIN 응답의 refresh 쿠키를 교차 출처(운영)에서 받으려면 credentials 가 필요하다.
export async function loginWithOAuth(
  provider: SocialProvider,
  code: string,
  state: string,
  rememberMe: boolean,
) {
  const result = await apiRequest<OAuthLoginResult>(`/auth/oauth/${provider}`, {
    method: 'POST',
    auth: false,
    credentials: 'include',
    json: { code, state, rememberMe },
  })
  if (result?.status === 'LOGIN') {
    if (
      typeof result.accessToken === 'string' &&
      result.accessToken.trim() &&
      Number.isFinite(result.expiresIn) &&
      result.expiresIn > 0 &&
      typeof result.onboardingCompleted === 'boolean'
    ) {
      return result
    }
  } else if (result?.status === 'SIGNUP_REQUIRED') {
    if (typeof result.signupToken === 'string' && typeof result.email === 'string') return result
  }
  throw new Error('소셜 로그인 응답을 확인해주세요.')
}

// AUTH-09. 가입 즉시 로그인이라 refresh 쿠키를 받으려면 AUTH-08 처럼 credentials 가 필요하다.
export async function signupWithOAuth(input: {
  signupToken: string
  username: string
  gender: Gender
  ageGroup: AgeGroup
  termsAgreed: true
  rememberMe: boolean
}) {
  const result = await apiRequest<LoginResponse>('/auth/oauth/signup', {
    method: 'POST',
    auth: false,
    credentials: 'include',
    json: input,
  })
  if (
    typeof result?.accessToken !== 'string' ||
    !result.accessToken.trim() ||
    !Number.isFinite(result.expiresIn) ||
    result.expiresIn <= 0 ||
    typeof result.onboardingCompleted !== 'boolean'
  ) {
    throw new Error('소셜 가입 응답을 확인해주세요.')
  }
  return result
}

export async function resetPassword(email: string, verificationToken: string, newPassword: string) {
  await apiRequest<void>('/auth/password-reset', {
    method: 'POST',
    auth: false,
    json: { email, verificationToken, newPassword },
  })
}

export async function getCurrentUser(signal?: AbortSignal) {
  const result = await apiRequest<unknown>('/users', { signal })
  if (
    typeof result !== 'object' ||
    result === null ||
    !('onboardingCompleted' in result) ||
    typeof result.onboardingCompleted !== 'boolean'
  ) {
    throw new Error('내 정보 응답 형식을 확인해주세요.')
  }
  return { onboardingCompleted: result.onboardingCompleted }
}
