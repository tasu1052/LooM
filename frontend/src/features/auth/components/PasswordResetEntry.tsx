import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Input'
import { getErrorMessage } from '../../../shared/api/errorMessages'
import { resetPassword } from '../api'
import { formatCountdown, useEmailVerification } from '../useEmailVerification'
import { isValidPassword, PASSWORD_REQUIREMENTS } from '../../../shared/utils/password'

export function PasswordResetEntry() {
  const navigate = useNavigate()
  const verification = useEmailVerification('PASSWORD_RESET')
  const [newPassword, setNewPassword] = useState('')
  const [passwordConfirmation, setPasswordConfirmation] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    if (
      !verification.isVerified ||
      !verification.verificationToken ||
      !verification.isVerificationCurrent()
    ) {
      setError('비밀번호를 바꾸려면 이메일 인증을 완료해주세요.')
      return
    }
    if (!isValidPassword(newPassword)) {
      setError(PASSWORD_REQUIREMENTS)
      return
    }
    if (newPassword !== passwordConfirmation) {
      setError('비밀번호가 일치하지 않아요.')
      return
    }

    setBusy(true)
    setError('')
    try {
      await resetPassword(verification.email.trim(), verification.verificationToken, newPassword)
      navigate('/login', {
        replace: true,
        state: {
          notice: '비밀번호를 변경했어요. 새 비밀번호로 로그인해주세요.',
          email: verification.email.trim(),
        },
      })
    } catch (resetError) {
      setError(
        getErrorMessage(resetError, '비밀번호를 변경하지 못했어요. 잠시 후 다시 시도해주세요.'),
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="auth-form auth-form--reset" onSubmit={submit} aria-busy={busy}>
      <div className="auth-form-heading">
        <p className="label-mono">RESET PASSWORD</p>
        <h1>비밀번호 찾기</h1>
        <p>가입한 이메일로 비밀번호를 다시 설정해요.</p>
      </div>
      <div className="auth-email-row">
        <Input
          label="이메일"
          name="email"
          type="email"
          autoComplete="email"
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
      {verification.isVerified && (
        <>
          <Input
            label="새 비밀번호"
            name="newPassword"
            type="password"
            autoComplete="new-password"
            minLength={8}
            maxLength={64}
            value={newPassword}
            onChange={(event) => setNewPassword(event.currentTarget.value)}
            disabled={verification.pending || busy}
            required
          />
          <Input
            label="새 비밀번호 확인"
            name="passwordConfirmation"
            type="password"
            autoComplete="new-password"
            maxLength={64}
            value={passwordConfirmation}
            onChange={(event) => setPasswordConfirmation(event.currentTarget.value)}
            disabled={verification.pending || busy}
            required
          />
          <Button type="submit" disabled={verification.pending || busy}>
            {busy ? '변경 중…' : '비밀번호 변경'}
          </Button>
        </>
      )}
      {verification.error && (
        <p className="auth-inline-message auth-inline-message--error" role="alert">
          {verification.error}
        </p>
      )}
      {error && (
        <p className="auth-inline-message auth-inline-message--error" role="alert">
          {error}
        </p>
      )}
      <Link className="auth-prompt" to="/login">
        로그인으로 돌아가기
      </Link>
    </form>
  )
}
