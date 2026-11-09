import { ONBOARDING_DRAFT_STORAGE_KEY } from '../../../shared/auth/storageKeys'
import { session } from '../../../shared/auth/session'

export type Fit = 'SLIM' | 'STANDARD' | 'OVER'
export type OnboardingStep = 1 | 2 | 3

export type OnboardingDraft = {
  heightCm: string
  weightKg: string
  fit: Fit | null
  lookIds: number[]
  step: OnboardingStep
}

const EMPTY_DRAFT: OnboardingDraft = {
  heightCm: '',
  weightKg: '',
  fit: null,
  lookIds: [],
  step: 1,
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

// 이전 버전 초안의 styles · situations · photoSelection 은 무시한다.
function isDraft(
  value: unknown,
): value is Omit<OnboardingDraft, 'lookIds'> & { lookIds?: unknown } {
  if (!value || typeof value !== 'object') return false

  const draft = value as Record<string, unknown>
  return (
    typeof draft.heightCm === 'string' &&
    typeof draft.weightKg === 'string' &&
    (draft.fit === null ||
      draft.fit === 'SLIM' ||
      draft.fit === 'STANDARD' ||
      draft.fit === 'OVER') &&
    (draft.step === 1 || draft.step === 2 || draft.step === 3)
  )
}

function readLookIds(value: unknown) {
  return Array.isArray(value)
    ? value.filter((id): id is number => typeof id === 'number' && Number.isSafeInteger(id))
    : []
}

export function readOnboardingDraft(): OnboardingDraft {
  resetForNewSession()
  try {
    const raw = sessionStorage.getItem(ONBOARDING_DRAFT_STORAGE_KEY)
    if (raw) {
      const value: unknown = JSON.parse(raw)
      if (isDraft(value)) {
        memoryDraft = {
          heightCm: value.heightCm,
          weightKg: value.weightKg,
          fit: value.fit,
          lookIds: readLookIds(value.lookIds),
          step: value.step,
        }
        return { ...memoryDraft }
      }
    }
    memoryDraft = { ...EMPTY_DRAFT }
    return { ...EMPTY_DRAFT }
  } catch {
    // 세션 저장소를 쓸 수 없으면 현재 탭 메모리의 입력값을 사용한다.
  }
  return { ...memoryDraft }
}

export function saveOnboardingDraft(draft: OnboardingDraft) {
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
