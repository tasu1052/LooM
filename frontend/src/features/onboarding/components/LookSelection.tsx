import { StepFooter } from '../../../shared/ui/StepFooter'
import { MIN_LOOKS } from '../api'
import type { OnboardingDraft } from '../model/onboardingDraft'
import { LookPicker } from './LookPicker'
import { OnboardingLayout } from './OnboardingLayout'

type LookSelectionProps = {
  draft: OnboardingDraft
  onChange: (lookIds: number[]) => void
  onBack: () => void
  onComplete: () => void
  notice?: string
}

export function LookSelection({
  draft,
  onChange,
  onBack,
  onComplete,
  notice = '',
}: LookSelectionProps) {
  const { lookIds } = draft
  return (
    <OnboardingLayout draft={draft}>
      <main className="flex min-w-0 flex-col px-6 pt-8 sm:px-10 lg:min-h-svh lg:px-14 lg:pt-12 lg:pb-10">
        <header className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="font-mono text-label-mono uppercase text-fg-accent">Style</p>
            <h1 className="mt-2 text-2xl font-semibold leading-tight text-fg sm:text-heading-page">
              선호하는 스타일을 골라주세요
            </h1>
            <p className="mt-2 text-body-small text-fg-muted">
              마음에 드는 코디를 {MIN_LOOKS}장 이상 골라주세요.
            </p>
            {notice && (
              <p role="alert" className="mt-2 text-body-small text-danger">
                {notice}
              </p>
            )}
          </div>
          <p
            aria-live="polite"
            aria-label={`${lookIds.length}벌 선택`}
            className="flex shrink-0 items-end gap-2 text-fg"
          >
            <span className="font-display text-display-number-large">{lookIds.length}</span>
            <span className="mb-1 text-body-small text-fg-muted">벌 선택</span>
          </p>
        </header>

        <div className="mt-5 lg:mt-8">
          <LookPicker selected={lookIds} onChange={onChange} />
        </div>

        <StepFooter
          onBack={onBack}
          status={`${lookIds.length}벌 선택`}
          nextLabel="다음"
          nextDisabled={lookIds.length < MIN_LOOKS}
          onNext={onComplete}
        />
      </main>
    </OnboardingLayout>
  )
}
