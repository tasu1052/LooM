import { useState } from 'react'
import { SocialSignupEntry } from '../../features/auth/components/SocialSignupEntry'
import type { SocialSignupInput } from '../../features/auth/components/SocialSignupEntry'
import { Button } from '../../shared/ui/Button'

export default function SocialSignupPreviewPage() {
  const [submittedProfile, setSubmittedProfile] = useState<SocialSignupInput | null>(null)

  if (submittedProfile) {
    return (
      <section className="auth-form" aria-label="소셜 가입 미리보기 완료">
        <p className="auth-inline-message" role="status">
          미리보기 입력을 완료했어요. 실제 소셜 가입 API는 아직 연결되지 않았습니다.
        </p>
        <Button type="button" onClick={() => setSubmittedProfile(null)}>
          다시 입력하기
        </Button>
      </section>
    )
  }

  return <SocialSignupEntry onComplete={async (profile) => setSubmittedProfile(profile)} />
}
