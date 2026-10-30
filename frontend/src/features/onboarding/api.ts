import { apiRequest } from '../../shared/api/client'
import type { PersonalColor } from '../../shared/types/personalColor'
import type { Situation, Style } from '../../shared/types/preferences'
import type { Fit } from './model/onboardingDraft'

export type OnboardingSaveRequest = {
  heightCm: number | null
  weightKg: number | null
  personalFit: Fit
  styles: Style[]
  situations: Situation[]
  personalColor: PersonalColor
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
