import { apiRequest } from '../../shared/api/client'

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
