import { useState } from 'react'
import { useNavigate } from 'react-router'
import { getErrorMessage } from '../../../shared/api/errorMessages'
import { session } from '../../../shared/auth/session'
import { Button } from '../../../shared/ui/Button'
import { saveOnboarding } from '../api'
import { resetOnboardingDraft } from '../model/onboardingDraft'

// 개발 모드 전용 (OnboardingPage 가 import.meta.env.DEV 로만 렌더). 임시값을 실제 API 로 저장해
// 추천처럼 서버가 온보딩을 확인하는 기능도 그대로 쓸 수 있게 한다.
export function DevOnboardingSkip() {
  const navigate = useNavigate()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function handleSkip() {
    setSaving(true)
    setError('')
    const token = session.getSnapshot().accessToken
    try {
      await saveOnboarding({
        heightCm: null,
        weightKg: null,
        personalFit: 'STANDARD',
        styles: ['CASUAL_DAILY'],
        situations: [],
        personalColor: 'SPRING_LIGHT',
      })
      if (token) session.verify(token, true)
      resetOnboardingDraft()
      navigate('/home', { replace: true })
    } catch (caught) {
      setError(getErrorMessage(caught, '온보딩 건너뛰기에 실패했어요.'))
      setSaving(false)
    }
  }

  return (
    <div className="fixed bottom-4 left-4 z-50 flex max-w-xs flex-col items-start gap-2">
      {error && (
        <p role="alert" className="bg-surface p-2 text-body-small text-fg">
          {error}
        </p>
      )}
      <Button type="button" disabled={saving} onClick={() => void handleSkip()}>
        [DEV] 온보딩 건너뛰기
      </Button>
    </div>
  )
}
