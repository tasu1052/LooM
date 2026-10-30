import { OnboardingEntry } from '../features/onboarding/components/OnboardingEntry'
import { PersonalColorDiagnosis } from '../features/personal-color/components/PersonalColorDiagnosis'

export default function OnboardingPage() {
  return (
    <OnboardingEntry
      renderPersonalColorStep={(stepProps) => <PersonalColorDiagnosis {...stepProps} />}
    />
  )
}
