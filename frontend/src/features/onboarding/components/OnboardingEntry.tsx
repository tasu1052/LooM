import { useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { getErrorMessage } from '../../../shared/api/errorMessages'
import { session } from '../../../shared/auth/session'
import type { PersonalColor } from '../../../shared/types/personalColor'
import { Button } from '../../../shared/ui/Button'
import { MeasureInput } from '../../../shared/ui/MeasureInput'
import { OnboardingLayout } from './OnboardingLayout'
import { PreferenceEntry } from './PreferenceEntry'
import { PhotoSelectionPreview } from './PhotoSelectionPreview'
import { saveOnboarding } from '../api'
import { FIT_OPTIONS } from '../model/options'
import {
  readOnboardingDraft,
  resetOnboardingDraft,
  saveOnboardingDraft,
  type OnboardingDraft,
  type Situation,
  type Style,
} from '../model/onboardingDraft'

// 퍼스널 컬러 단계 UI 는 features/personal-color 가 구현하고, feature 간 직접 import 를
// 피하려고 pages 가 이 계약으로 조립해 내려준다 (CODE-STYLE FE 폴더 규칙).
export type PersonalColorStepProps = {
  onBack: () => void
  onConfirm: (personalColor: PersonalColor) => void
  confirming: boolean
  confirmError: string
}

type OnboardingEntryProps = {
  renderPersonalColorStep: (props: PersonalColorStepProps) => ReactNode
}

function toMeasure(value: string) {
  const trimmed = value.trim()
  if (!trimmed) return null
  const parsed = Number(trimmed)
  return Number.isFinite(parsed) ? parsed : null
}

function toggleValue<T>(values: T[], value: T) {
  return values.includes(value) ? values.filter((current) => current !== value) : [...values, value]
}

export function OnboardingEntry({ renderPersonalColorStep }: OnboardingEntryProps) {
  const navigate = useNavigate()
  const [draft, setDraft] = useState<OnboardingDraft>(readOnboardingDraft)
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [showSituations, setShowSituations] = useState(false)
  const hasRequiredAnswers = Boolean(draft.fit)

  function updateDraft<Key extends keyof OnboardingDraft>(key: Key, value: OnboardingDraft[Key]) {
    setDraft((current) => {
      const next = { ...current, [key]: value }
      saveOnboardingDraft(next)
      return next
    })
    setNotice('')
  }

  function handleContinue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!hasRequiredAnswers) return

    updateDraft('step', 2)
  }

  function handleToggleStyle(value: Style) {
    updateDraft('styles', toggleValue(draft.styles, value))
  }

  function handleToggleSituation(value: Situation) {
    updateDraft('situations', toggleValue(draft.situations, value))
  }

  async function handleComplete(personalColor: PersonalColor) {
    if (saving) return
    if (draft.photoSelection) {
      setSaveError('옷 선택 정보를 저장하는 기능을 준비하고 있어요. 잠시 후 다시 시도해주세요.')
      return
    }
    if (!draft.fit || draft.styles.length === 0 || draft.situations.length === 0) {
      updateDraft('step', draft.fit ? 2 : 1)
      return
    }
    setSaving(true)
    setSaveError('')
    const token = session.getSnapshot().accessToken
    try {
      await saveOnboarding({
        heightCm: toMeasure(draft.heightCm),
        weightKg: toMeasure(draft.weightKg),
        personalFit: draft.fit,
        styles: draft.styles,
        situations: draft.situations,
        personalColor,
      })
      if (token) session.verify(token, true)
      resetOnboardingDraft()
      navigate('/', { replace: true })
    } catch (error) {
      setSaveError(getErrorMessage(error, '온보딩 저장에 실패했어요. 잠시 후 다시 시도해주세요.'))
      setSaving(false)
    }
  }

  if (draft.step === 2) {
    if (!showSituations) {
      return (
        <PhotoSelectionPreview
          initialSelection={draft.photoSelection}
          onSelectionChange={(selection) => updateDraft('photoSelection', selection)}
          onBack={() => updateDraft('step', 1)}
          onComplete={() => setShowSituations(true)}
        />
      )
    }
    return (
      <OnboardingLayout draft={draft}>
        <PreferenceEntry
          styles={draft.styles}
          situations={draft.situations}
          showStyle={false}
          onToggleStyle={handleToggleStyle}
          onToggleSituation={handleToggleSituation}
          onBack={() => setShowSituations(false)}
          onContinue={() => updateDraft('step', 3)}
        />
      </OnboardingLayout>
    )
  }

  if (draft.step === 3) {
    return (
      <OnboardingLayout draft={draft}>
        {renderPersonalColorStep({
          onBack: () => {
            setShowSituations(true)
            updateDraft('step', 2)
          },
          onConfirm: (personalColor) => void handleComplete(personalColor),
          confirming: saving,
          confirmError: saveError,
        })}
      </OnboardingLayout>
    )
  }

  return (
    <OnboardingLayout draft={draft}>
      <main className="flex min-w-0 flex-col px-6 pt-8 pb-8 sm:px-10 lg:min-h-svh lg:px-14 lg:pt-12 lg:pb-10">
        <header>
          <p className="font-mono text-label-mono uppercase text-fg-accent">Basic info</p>
          <h1 className="mt-3 break-keep text-heading-page text-fg">기본 정보를 알려주세요</h1>
          <p className="mt-3 break-keep text-body-default text-fg-muted">
            선호 핏을 선택하고 키와 몸무게를 입력하면 더 잘 어울리는 옷을 추천해드릴게요.
          </p>
        </header>

        <form
          className="mt-8 flex flex-1 flex-col justify-between gap-10 lg:mt-10"
          onSubmit={handleContinue}
        >
          <div className="flex flex-col gap-8">
            <section className="grid gap-3">
              <h2 className="flex items-center gap-3 text-ui-field-label text-fg">
                키 · 몸무게{' '}
                <span className="font-mono text-label-mono text-fg-muted">Optional</span>
              </h2>
              <div className="grid gap-6 sm:grid-cols-2">
                <MeasureInput
                  label="키"
                  name="heightCm"
                  unit="cm"
                  placeholder="선택"
                  value={draft.heightCm}
                  onChange={(event) => updateDraft('heightCm', event.currentTarget.value)}
                />
                <MeasureInput
                  label="몸무게"
                  name="weightKg"
                  unit="kg"
                  placeholder="선택"
                  value={draft.weightKg}
                  onChange={(event) => updateDraft('weightKg', event.currentTarget.value)}
                />
              </div>
              <p className="text-body-micro text-fg-muted">
                입력하지 않아도 추천을 받을 수 있어요. 키와 몸무게는 다른 사람에게 공개되지 않아요.
              </p>
            </section>

            <fieldset className="m-0 grid gap-3 border-0 p-0">
              <legend className="flex items-center gap-3 text-ui-field-label text-fg">
                선호 핏 <span className="font-mono text-label-mono text-fg-accent">Required</span>
              </legend>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {FIT_OPTIONS.map((option) => (
                  <label key={option.value} className="block min-w-0 cursor-pointer">
                    <input
                      className="peer sr-only"
                      type="radio"
                      name="personalFit"
                      value={option.value}
                      aria-label={`${option.label} (${option.value})`}
                      checked={draft.fit === option.value}
                      onChange={() => updateDraft('fit', option.value)}
                      required
                    />
                    <span className="flex h-full min-w-0 flex-col gap-3 border border-line bg-surface p-3 transition-colors peer-checked:outline peer-checked:outline-2 peer-checked:outline-accent peer-checked:outline-offset-1 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-accent peer-focus-visible:outline-offset-1">
                      <span className="flex h-28 items-end justify-center overflow-hidden bg-sunken pt-4">
                        <span
                          aria-hidden="true"
                          className={`h-23 border-x border-t border-line-strong ${option.silhouette}`}
                        />
                      </span>
                      <span className="flex items-center justify-between gap-2">
                        <span className="text-title-default text-fg">{option.label}</span>
                        <span className="font-mono text-label-mono uppercase text-fg-muted">
                          {option.value}
                        </span>
                      </span>
                      <span className="text-body-micro text-fg-secondary">
                        {option.description}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>

          <footer className="flex flex-col items-end gap-3 border-t border-line-subtle pt-6">
            {notice && (
              <p role="status" className="w-full text-body-small text-fg-muted">
                {notice}
              </p>
            )}
            <Button type="submit" size="lg" disabled={!hasRequiredAnswers}>
              다음 단계
            </Button>
          </footer>
        </form>
      </main>
    </OnboardingLayout>
  )
}
