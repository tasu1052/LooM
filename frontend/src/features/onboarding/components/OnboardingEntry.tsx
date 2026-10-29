import { useState, type FormEvent } from 'react'
import { Button } from '../../../shared/ui/Button'
import { Chip } from '../../../shared/ui/Chip'
import { MeasureInput } from '../../../shared/ui/MeasureInput'
import { OnboardingLayout } from './OnboardingLayout'
import { PersonalColorPendingStep } from './PersonalColorPendingStep'
import { PreferenceEntry } from './PreferenceEntry'
import { AGE_GROUPS, FIT_OPTIONS, GENDERS } from '../model/options'
import {
  readOnboardingDraft,
  saveOnboardingDraft,
  type OnboardingDraft,
  type Situation,
  type Style,
} from '../model/onboardingDraft'

function toggleValue<T>(values: T[], value: T) {
  return values.includes(value) ? values.filter((current) => current !== value) : [...values, value]
}

export function OnboardingEntry() {
  const [draft, setDraft] = useState<OnboardingDraft>(readOnboardingDraft)
  const [notice, setNotice] = useState('')
  const hasRequiredAnswers = Boolean(draft.gender && draft.ageGroup && draft.fit)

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

  if (draft.step === 2) {
    return (
      <OnboardingLayout draft={draft}>
        <PreferenceEntry
          styles={draft.styles}
          situations={draft.situations}
          onToggleStyle={handleToggleStyle}
          onToggleSituation={handleToggleSituation}
          onBack={() => updateDraft('step', 1)}
          onContinue={() => updateDraft('step', 3)}
        />
      </OnboardingLayout>
    )
  }

  if (draft.step === 3) {
    return (
      <OnboardingLayout draft={draft}>
        <PersonalColorPendingStep onBack={() => updateDraft('step', 2)} />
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
            성별과 연령대, 선호 핏을 알려주시면 더 잘 어울리는 옷을 추천해드릴게요.
          </p>
        </header>

        <form
          className="mt-8 flex flex-1 flex-col justify-between gap-10 lg:mt-10"
          onSubmit={handleContinue}
        >
          <div className="flex flex-col gap-8">
            <fieldset className="m-0 grid gap-3 border-0 p-0">
              <legend className="flex items-center gap-3 text-ui-field-label text-fg">
                성별 <span className="font-mono text-label-mono text-fg-accent">Required</span>
              </legend>
              <div role="group" aria-label="성별 선택" className="flex flex-wrap gap-3">
                {GENDERS.map((option) => (
                  <Chip
                    key={option.value}
                    selected={draft.gender === option.value}
                    size="lg"
                    aria-label={option.label}
                    onClick={() => updateDraft('gender', option.value)}
                  >
                    {option.label}
                  </Chip>
                ))}
              </div>
            </fieldset>

            <fieldset className="m-0 grid gap-3 border-0 p-0">
              <legend className="flex items-center gap-3 text-ui-field-label text-fg">
                연령대 <span className="font-mono text-label-mono text-fg-accent">Required</span>
              </legend>
              <div role="group" aria-label="연령대 선택" className="flex flex-wrap gap-3">
                {AGE_GROUPS.map((option) => (
                  <Chip
                    key={option.value}
                    selected={draft.ageGroup === option.value}
                    size="lg"
                    aria-label={option.label}
                    onClick={() => updateDraft('ageGroup', option.value)}
                  >
                    {option.label}
                  </Chip>
                ))}
              </div>
            </fieldset>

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
