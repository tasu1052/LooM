import { Button } from '../../../shared/ui/Button'
import { Chip } from '../../../shared/ui/Chip'
import { SITUATION_OPTIONS, STYLE_OPTIONS } from '../model/options'
import type { Situation, Style } from '../model/onboardingDraft'

type PreferenceEntryProps = {
  styles: Style[]
  situations: Situation[]
  onToggleStyle: (value: Style) => void
  onToggleSituation: (value: Situation) => void
  onBack: () => void
  onContinue: () => void
  showStyle?: boolean
}

export function PreferenceEntry({
  styles,
  situations,
  onToggleStyle,
  onToggleSituation,
  onBack,
  onContinue,
  showStyle = true,
}: PreferenceEntryProps) {
  const canContinue = (!showStyle || styles.length > 0) && situations.length > 0

  return (
    <main className="flex min-w-0 flex-col px-6 pt-8 pb-8 sm:px-10 lg:min-h-svh lg:px-14 lg:pt-12 lg:pb-10">
      <header>
        <p className="font-mono text-label-mono uppercase text-fg-accent">Your preferences</p>
        <h1 className="mt-3 break-keep text-heading-page text-fg">어떤 옷을 즐겨 입나요?</h1>
        <p className="mt-3 break-keep text-body-default text-fg-muted">
          {showStyle
            ? '선호하는 스타일과 자주 입는 상황을 골라주세요. 각 항목은 여러 개 선택할 수 있어요.'
            : '자주 입는 상황을 골라주세요. 여러 개 선택할 수 있어요.'}
        </p>
      </header>

      <div className="mt-10 flex flex-1 flex-col gap-10">
        {showStyle && (
          <fieldset className="m-0 grid gap-4 border-0 p-0">
            <legend className="flex items-center gap-3 text-ui-field-label text-fg">
              선호 스타일 <span className="font-mono text-label-mono text-fg-accent">Required</span>
            </legend>
            <div role="group" aria-label="선호 스타일 선택" className="flex flex-wrap gap-3">
              {STYLE_OPTIONS.map((option) => (
                <Chip
                  key={option.value}
                  selected={styles.includes(option.value)}
                  size="md"
                  onClick={() => onToggleStyle(option.value)}
                >
                  {option.label}
                </Chip>
              ))}
            </div>
            <p className="text-body-micro text-fg-muted">한 개 이상 선택해주세요.</p>
          </fieldset>
        )}

        <fieldset className="m-0 grid gap-4 border-0 p-0">
          <legend className="flex items-center gap-3 text-ui-field-label text-fg">
            자주 입는 상황{' '}
            <span className="font-mono text-label-mono text-fg-accent">Required</span>
          </legend>
          <div role="group" aria-label="자주 입는 상황 선택" className="flex flex-wrap gap-3">
            {SITUATION_OPTIONS.map((option) => (
              <Chip
                key={option.value}
                selected={situations.includes(option.value)}
                size="md"
                onClick={() => onToggleSituation(option.value)}
              >
                {option.label}
              </Chip>
            ))}
          </div>
          <p className="text-body-micro text-fg-muted">한 개 이상 선택해주세요.</p>
        </fieldset>
      </div>

      <footer className="mt-10 flex flex-wrap justify-between gap-3 border-t border-line-subtle pt-6">
        <Button variant="secondary" size="md" onClick={onBack}>
          이전 단계
        </Button>
        <Button size="lg" disabled={!canContinue} onClick={onContinue}>
          다음 단계
        </Button>
      </footer>
    </main>
  )
}
