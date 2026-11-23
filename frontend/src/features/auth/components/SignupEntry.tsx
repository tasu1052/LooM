import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Input'
import { AuthTabs } from './AuthTabs'
import { SignupProfileFields } from './SignupProfileFields'
import type { SignupProfileValues } from './SignupProfileFields'
import { signup } from '../api'
import { getErrorMessage } from '../../../shared/api/errorMessages'
import { formatCountdown, useEmailVerification } from '../useEmailVerification'
import { isValidPassword, PASSWORD_REQUIREMENTS } from '../../../shared/utils/password'

/** 회원가입 한시 중단. true 면 [가입하고 취향 엮기 시작] 을 눌러도 아무 일도 일어나지 않는다 */
const SIGNUP_PAUSED = true

export function SignupEntry() {
  const navigate = useNavigate()
  const verification = useEmailVerification('SIGNUP')
  const [password, setPassword] = useState('')
  const [passwordConfirmation, setPasswordConfirmation] = useState('')
  const [profile, setProfile] = useState<SignupProfileValues>({
    username: '',
    gender: null,
    ageGroup: null,
    termsAgreed: false,
    privacyAgreed: false,
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const errorMessage = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    if (error) errorMessage.current?.scrollIntoView?.({ block: 'nearest' })
  }, [error])

  function updateProfile(values: Partial<SignupProfileValues>) {
    setProfile((current) => ({ ...current, ...values }))
    setError('')
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (SIGNUP_PAUSED || busy) return
    if (
      !verification.isVerified ||
      !verification.verificationToken ||
      !verification.isVerificationCurrent()
    ) {
      setError('가입을 계속하려면 이메일 인증을 완료해주세요.')
      return
    }
    if (!isValidPassword(password)) {
      setError(PASSWORD_REQUIREMENTS)
      return
    }
    if (password !== passwordConfirmation) {
      setError('비밀번호가 일치하지 않아요.')
      return
    }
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
      await signup({
        email: verification.email.trim(),
        password,
        username: profile.username.trim(),
        gender: profile.gender,
        ageGroup: profile.ageGroup,
        termsAgreed: true,
        verificationToken: verification.verificationToken,
      })
      navigate('/login', {
        replace: true,
        state: {
          notice: '회원가입이 완료됐어요. 로그인해주세요.',
          email: verification.email.trim(),
        },
      })
    } catch (signupError) {
      setError(
        getErrorMessage(signupError, '회원가입을 완료하지 못했어요. 잠시 후 다시 시도해주세요.'),
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="auth-form auth-form--signup" onSubmit={submit} aria-busy={busy}>
      <AuthTabs active="signup" />
      <div className="auth-email-row">
        <Input
          label="아이디 (이메일)"
          name="email"
          type="email"
          autoComplete="username"
          value={verification.email}
          onChange={(event) => {
            verification.changeEmail(event.currentTarget.value)
            setError('')
          }}
          required
        />
        <Button
          type="button"
          variant="secondary"
          size="md"
          onClick={verification.requestCode}
          disabled={
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(verification.email.trim()) ||
            verification.pending ||
            verification.secondsUntilResend > 0
          }
        >
          {verification.hasRequested
            ? verification.secondsUntilResend > 0
              ? `${verification.secondsUntilResend}초 후 재요청`
              : '인증번호 재요청'
            : '인증번호 받기'}
        </Button>
      </div>
      {verification.error && verification.errorSource === 'email' && (
        <p className="auth-inline-message auth-inline-message--error" role="alert">
          {verification.error}
        </p>
      )}
      {verification.hasRequested && (
        <div className="auth-verification-fields">
          <div className="auth-email-row">
            <Input
              label="인증번호"
              name="verificationCode"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="6자리 숫자"
              maxLength={6}
              value={verification.code}
              onChange={(event) => verification.changeCode(event.currentTarget.value)}
              disabled={Boolean(verification.verificationToken)}
            />
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={verification.verifyCode}
              disabled={
                verification.isVerified ||
                Boolean(verification.verificationToken) ||
                verification.pending ||
                !/^[0-9]{6}$/.test(verification.code) ||
                verification.secondsUntilExpiry === 0
              }
            >
              {verification.isVerified ? '인증 완료' : '인증 확인'}
            </Button>
          </div>
          {verification.error && verification.errorSource === 'code' && (
            <p className="auth-inline-message auth-inline-message--error" role="alert">
              {verification.error}
            </p>
          )}
          <p className="auth-caption" aria-live="polite">
            {verification.isVerified
              ? verification.notice
              : verification.verificationToken
                ? '이메일 인증이 만료됐어요. 인증번호를 다시 요청해주세요.'
                : verification.secondsUntilExpiry > 0
                  ? `인증번호가 ${formatCountdown(verification.secondsUntilExpiry)} 후 만료돼요.`
                  : '인증번호가 만료됐어요. 다시 요청해주세요.'}
          </p>
        </div>
      )}
      {verification.notice && !verification.isVerified && (
        <p className="auth-inline-message" role="status">
          {verification.notice}
        </p>
      )}
      <Input
        label="비밀번호"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={8}
        maxLength={64}
        value={password}
        onChange={(event) => setPassword(event.currentTarget.value)}
        disabled={busy}
        required
      />
      <Input
        label="비밀번호 확인"
        name="passwordConfirmation"
        type="password"
        autoComplete="new-password"
        maxLength={64}
        value={passwordConfirmation}
        onChange={(event) => setPasswordConfirmation(event.currentTarget.value)}
        disabled={busy}
        required
      />
      <SignupProfileFields values={profile} onChange={updateProfile} disabled={busy} />
      <p className="auth-prompt">
        이미 계정이 있나요? <Link to="/login">로그인</Link>
      </p>
      {error && (
        <p
          ref={errorMessage}
          className="auth-inline-message auth-inline-message--error"
          role="alert"
        >
          {error}
        </p>
      )}
      {/* 아래 칸은 인증 전에도 미리 채울 수 있다. 가입 버튼만 인증을 마쳐야 눌린다 */}
      {!verification.isVerified && (
        <p className="auth-caption">이메일 인증을 마치면 가입할 수 있어요.</p>
      )}
      <Button type="submit" disabled={!verification.isVerified || verification.pending || busy}>
        {busy ? '가입 중…' : '가입하고 취향 엮기 시작'}
      </Button>
    </form>
  )
}
