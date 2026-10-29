import { useState, type FormEvent } from 'react'
import { Button } from '../../../shared/ui/Button'
import { Chip } from '../../../shared/ui/Chip'
import { Logo } from '../../../shared/ui/Logo'
import { MeasureInput } from '../../../shared/ui/MeasureInput'
import { Progress } from '../../../shared/ui/Progress'
import {
  readOnboardingDraft,
  saveOnboardingDraft,
  type AgeGroup,
  type Fit,
  type Gender,
  type OnboardingBasicInfo,
} from '../model/onboardingDraft'

const STEPS = ['기본 정보', '취향 선택', '퍼스널 컬러']

const GENDERS: { label: string; value: Gender }[] = [
  { label: '남성', value: 'MALE' },
  { label: '여성', value: 'FEMALE' },
]

const AGE_GROUPS: { label: string; value: AgeGroup }[] = [
  { label: '10대', value: 'UNDER_20' },
  { label: '20대 초반', value: 'EARLY_TWENTIES' },
  { label: '20대 후반', value: 'LATE_TWENTIES' },
  { label: '30대 이상', value: 'THIRTIES_PLUS' },
]

const FIT_OPTIONS: {
  value: Fit
  label: string
  description: string
  silhouette: string
}[] = [
  {
    value: 'SLIM',
    label: '슬림핏',
    description: '몸에 맞게 떨어지는',
    silhouette: 'w-18',
  },
  {
    value: 'STANDARD',
    label: '정핏',
    description: '적당히 여유 있는',
    silhouette: 'w-24',
  },
  {
    value: 'OVER',
    label: '오버핏',
    description: '실루엣이 넉넉한',
    silhouette: 'w-36',
  },
]

function optionLabel<T extends string>(options: { label: string; value: T }[], value: T | null) {
  return options.find((option) => option.value === value)?.label ?? '미선택'
}

export function OnboardingEntry() {
  const [draft, setDraft] = useState<OnboardingBasicInfo>(readOnboardingDraft)
  const [notice, setNotice] = useState('')
  const hasRequiredAnswers = Boolean(draft.gender && draft.ageGroup && draft.fit)

  function updateDraft<Key extends keyof OnboardingBasicInfo>(
    key: Key,
    value: OnboardingBasicInfo[Key],
  ) {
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

    saveOnboardingDraft(draft)
    setNotice(
      '기본 정보를 임시 보관했어요. 취향 선택 화면이 연결되면 이어서 진행할 수 있어요. 전체 저장은 온보딩 마지막에 진행돼요.',
    )
  }

  return (
    <div className="grid min-h-svh grid-cols-1 bg-page text-fg lg:grid-cols-[25%_minmax(0,1fr)]">
      <aside className="flex min-w-0 flex-col gap-7 border-b border-line-strong p-6 lg:min-h-svh lg:border-r lg:border-b-0 lg:p-10">
        <Logo />

        <section aria-label="온보딩 단계" className="flex flex-col gap-3">
          <p className="font-mono text-label-mono uppercase text-fg-muted">Step 01 / 03</p>
          <Progress step={1} total={3} aria-label="온보딩 진행" />
          <ol className="m-0 grid list-none grid-cols-3 gap-2 p-0 text-body-micro">
            {STEPS.map((step, index) => (
              <li
                key={step}
                aria-current={index === 0 ? 'step' : undefined}
                className={index === 0 ? 'font-semibold text-fg' : 'text-fg-muted'}
              >
                {step}
              </li>
            ))}
          </ol>
        </section>

        <section className="flex flex-col gap-4 border-t border-line-subtle pt-6">
          <div>
            <p className="text-title-default text-fg">추천 프로필</p>
            <p className="mt-2 text-body-small text-fg-muted">
              선택한 기본 정보가 나에게 맞는 추천의 기준이 돼요.
            </p>
          </div>
          <dl className="m-0 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3 text-body-small">
              <dt className="text-fg-muted">성별</dt>
              <dd className="m-0 text-fg">{optionLabel(GENDERS, draft.gender)}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 text-body-small">
              <dt className="text-fg-muted">연령대</dt>
              <dd className="m-0 text-fg">{optionLabel(AGE_GROUPS, draft.ageGroup)}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 text-body-small">
              <dt className="text-fg-muted">선호 핏</dt>
              <dd className="m-0 text-fg">
                {FIT_OPTIONS.find((option) => option.value === draft.fit)?.label ?? '미선택'}
              </dd>
            </div>
          </dl>
          <p className="text-body-micro text-fg-muted">
            온보딩을 건너뛸 수는 없어요. 키와 몸무게는 선택 입력이에요.
          </p>
        </section>
      </aside>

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
    </div>
  )
}
