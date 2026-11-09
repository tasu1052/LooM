import { apiRequest } from '../../shared/api/client'
import type { PersonalColor } from '../../shared/types/personalColor'
import type { Fit } from './model/onboardingDraft'

export type OnboardingSaveRequest = {
  heightCm: number | null
  weightKg: number | null
  personalFit: Fit
  lookIds: number[]
  personalColor: PersonalColor
}

export type OnboardingLook = { lookId: number; imageUrl: string }

// 고른 사진이 이보다 적으면 서버가 400 을 준다 (#91).
export const MIN_LOOKS = 3

// USER-06. 성별은 서버가 가입 값으로 정한다.
export async function getOnboardingLooks(signal?: AbortSignal) {
  const result = await apiRequest<OnboardingLook[]>('/users/onboarding/looks', { signal })
  if (!Array.isArray(result)) throw new Error('코디 사진 응답을 확인해주세요.')
  return result
}

// USER-02. 온보딩 ①②③을 한 번에 전체 교체 저장한다 (spec/02, DECISIONS #57).
export async function saveOnboarding(input: OnboardingSaveRequest) {
  const result = await apiRequest<{ onboardingCompleted: boolean }>('/users/onboarding', {
    method: 'PUT',
    json: input,
  })
  if (typeof result?.onboardingCompleted !== 'boolean') {
    throw new Error('온보딩 저장 응답을 확인해주세요.')
  }
  return result
}
