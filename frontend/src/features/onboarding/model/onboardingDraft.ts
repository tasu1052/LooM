import { ONBOARDING_DRAFT_STORAGE_KEY } from '../../../shared/auth/storageKeys'
import { session } from '../../../shared/auth/session'

export type Gender = 'MALE' | 'FEMALE'
export type AgeGroup = 'UNDER_20' | 'EARLY_TWENTIES' | 'LATE_TWENTIES' | 'THIRTIES_PLUS'
export type Fit = 'SLIM' | 'STANDARD' | 'OVER'

export type OnboardingBasicInfo = {
  gender: Gender | null
  ageGroup: AgeGroup | null
  heightCm: string
  weightKg: string
  fit: Fit | null
}

const EMPTY_DRAFT: OnboardingBasicInfo = {
  gender: null,
  ageGroup: null,
  heightCm: '',
  weightKg: '',
  fit: null,
}

let memoryDraft = { ...EMPTY_DRAFT }
let memorySessionToken = session.getSnapshot().accessToken

function resetForNewSession() {
  const currentToken = session.getSnapshot().accessToken
  if (currentToken !== memorySessionToken) {
    memoryDraft = { ...EMPTY_DRAFT }
    memorySessionToken = currentToken
  }
}

function isDraft(value: unknown): value is OnboardingBasicInfo {
  if (!value || typeof value !== 'object') return false

  const draft = value as Record<string, unknown>
  return (
    (draft.gender === null || draft.gender === 'MALE' || draft.gender === 'FEMALE') &&
    (draft.ageGroup === null ||
      draft.ageGroup === 'UNDER_20' ||
      draft.ageGroup === 'EARLY_TWENTIES' ||
      draft.ageGroup === 'LATE_TWENTIES' ||
      draft.ageGroup === 'THIRTIES_PLUS') &&
    typeof draft.heightCm === 'string' &&
    typeof draft.weightKg === 'string' &&
    (draft.fit === null || draft.fit === 'SLIM' || draft.fit === 'STANDARD' || draft.fit === 'OVER')
  )
}

export function readOnboardingDraft(): OnboardingBasicInfo {
  resetForNewSession()
  try {
    const raw = sessionStorage.getItem(ONBOARDING_DRAFT_STORAGE_KEY)
    if (raw) {
      const value: unknown = JSON.parse(raw)
      if (isDraft(value)) {
        memoryDraft = { ...value }
        return { ...value }
      }
    }
    memoryDraft = { ...EMPTY_DRAFT }
    return { ...EMPTY_DRAFT }
  } catch {
    // 세션 저장소를 쓸 수 없으면 현재 탭 메모리의 입력값을 사용한다.
  }
  return { ...memoryDraft }
}

export function saveOnboardingDraft(draft: OnboardingBasicInfo) {
  resetForNewSession()
  memoryDraft = { ...draft }
  try {
    sessionStorage.setItem(ONBOARDING_DRAFT_STORAGE_KEY, JSON.stringify(memoryDraft))
  } catch {
    // 저장소 실패가 입력 화면 사용을 막지 않도록 메모리 값은 유지한다.
  }
}

export function resetOnboardingDraft() {
  memorySessionToken = session.getSnapshot().accessToken
  memoryDraft = { ...EMPTY_DRAFT }
  try {
    sessionStorage.removeItem(ONBOARDING_DRAFT_STORAGE_KEY)
  } catch {
    // 세션 저장소를 쓸 수 없어도 다음 로그인은 메모리의 빈 초안으로 시작한다.
  }
}
