import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Button } from '../../../shared/ui/Button'
import { getErrorMessage } from '../../../shared/api/errorMessages'
import type { AgeGroup, Gender } from '../../../shared/types/userProfile'
import { AuthTabs } from './AuthTabs'
import { SignupProfileFields } from './SignupProfileFields'
import type { SignupProfileValues } from './SignupProfileFields'

export type SocialSignupInput = {
  username: string
  gender: Gender
  ageGroup: AgeGroup
  termsAgreed: true
}

type SocialSignupEntryProps = {
  onComplete: (input: SocialSignupInput) => Promise<void>
  email?: string
  initialUsername?: string
}

/** 회원가입 한시 중단. true 면 [가입 완료] 를 눌러도 아무 일도 일어나지 않는다 (소셜 로그인 버튼은 그대로) */
const SIGNUP_PAUSED = true

export function SocialSignupEntry({
  onComplete,
  email,
  initialUsername = '',
}: SocialSignupEntryProps) {
  const [profile, setProfile] = useState<SignupProfileValues>({
    username: initialUsername,
    gender: null,
    ageGroup: null,
    termsAgreed: false,
    privacyAgreed: false,
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  function updateProfile(values: Partial<SignupProfileValues>) {
    setProfile((current) => ({ ...current, ...values }))
    setError('')
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (SIGNUP_PAUSED || busy) return
    if (
      !profile.username.trim() ||
      !profile.gender ||
      !profile.ageGroup ||
      !profile.termsAgreed ||
      !profile.privacyAgreed
    ) {
      setError('닉네임, 성별, 연령대와 필수 동의를 확인해주세요.')
      return
    }

    setBusy(true)
    setError('')
    try {
      await onComplete({
        username: profile.username.trim(),
        gender: profile.gender,
        ageGroup: profile.ageGroup,
        termsAgreed: true,
      })
    } catch (completeError) {
      setError(
        getErrorMessage(
          completeError,
          '소셜 회원가입을 완료하지 못했어요. 잠시 후 다시 시도해주세요.',
        ),
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="auth-form auth-form--signup" onSubmit={submit} aria-busy={busy}>
      <AuthTabs active="signup" />
      <header className="auth-form-heading">
        <h1>추가 정보를 입력해주세요</h1>
        <p>추천을 시작할 수 있도록 닉네임과 기본 프로필을 설정해주세요.</p>
        {email && <p>가입 이메일: {email}</p>}
      </header>
      <SignupProfileFields values={profile} onChange={updateProfile} disabled={busy} />
      <Button type="submit" disabled={busy}>
        {busy ? '가입 중…' : '가입 완료'}
      </Button>
      <p className="auth-prompt">
        다른 계정으로 진행할까요? <Link to="/login">로그인으로 돌아가기</Link>
      </p>
      {error && (
        <p className="auth-inline-message auth-inline-message--error" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}
