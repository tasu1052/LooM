import { ONBOARDING_DRAFT_STORAGE_KEY } from '../../../shared/auth/storageKeys'
import { session } from '../../../shared/auth/session'
import type { Situation, Style } from '../../../shared/types/preferences'
import type { PhotoSelection } from './photoSelection'
export type { Situation, Style } from '../../../shared/types/preferences'

export type Fit = 'SLIM' | 'STANDARD' | 'OVER'
export type OnboardingStep = 1 | 2 | 3

export type OnboardingDraft = {
  heightCm: string
  weightKg: string
  fit: Fit | null
  styles: Style[]
  situations: Situation[]
  step: OnboardingStep
  photoSelection?: PhotoSelection
}

const STYLE_VALUES: Style[] = [
  'FORMAL_CLASSIC',
  'CASUAL_DAILY',
  'STREET_HIPHOP',
  'AMEKAJI_GORPCORE',
]
const SITUATION_VALUES: Situation[] = ['DAILY', 'WORK', 'FORMAL', 'DATE', 'EXERCISE', 'TRAVEL']

const EMPTY_DRAFT: OnboardingDraft = {
  heightCm: '',
  weightKg: '',
  fit: null,
  styles: [],
  situations: [],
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

function isDraft(value: unknown): value is OnboardingDraft {
  if (!value || typeof value !== 'object') return false

  const draft = value as Record<string, unknown>
  return (
    typeof draft.heightCm === 'string' &&
    typeof draft.weightKg === 'string' &&
    (draft.fit === null ||
      draft.fit === 'SLIM' ||
      draft.fit === 'STANDARD' ||
      draft.fit === 'OVER') &&
    Array.isArray(draft.styles) &&
    draft.styles.every((style) => STYLE_VALUES.includes(style as Style)) &&
    Array.isArray(draft.situations) &&
    draft.situations.every((situation) => SITUATION_VALUES.includes(situation as Situation)) &&
    (draft.photoSelection === undefined || isPhotoSelection(draft.photoSelection)) &&
    (draft.step === 1 || draft.step === 2 || draft.step === 3)
  )
}

function isPhotoSelection(value: unknown): value is PhotoSelection {
  if (!value || typeof value !== 'object') return false
  const selection = value as Record<string, unknown>
  return (
    typeof selection.page === 'number' &&
    Number.isInteger(selection.page) &&
    selection.page >= 0 &&
    selection.page < 5 &&
    Array.isArray(selection.selectedByPage) &&
    selection.selectedByPage.length === 5 &&
    selection.selectedByPage.every(
      (page: unknown) =>
        Array.isArray(page) &&
        page.every((id: unknown) => typeof id === 'number' && Number.isSafeInteger(id) && id > 0),
    )
  )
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
          styles: value.styles,
          situations: value.situations,
          step: value.step,
          ...(value.photoSelection ? { photoSelection: value.photoSelection } : {}),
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
