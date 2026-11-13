import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Input'
import { Checkbox } from '../../../shared/ui/Checkbox'
import { ApiError } from '../../../shared/api/apiError'
import { getErrorMessage } from '../../../shared/api/errorMessages'
import { session } from '../../../shared/auth/session'
import divider from '../../../assets/figma/divider.svg'
import googleIcon from '../../../assets/social/google-login-icon.png'
import kakaoIcon from '../../../assets/social/kakao-login-icon.svg'
import naverIcon from '../../../assets/social/naver-login-icon.png'
import { AuthTabs } from './AuthTabs'
import { login } from '../api'
import { startSocialLogin, type SocialProvider } from '../socialLogin'

type LoginLocationState = { notice?: unknown; email?: unknown }

export function LoginEntry() {
  const location = useLocation()
  const navigate = useNavigate()
  const routeState = location.state as LoginLocationState | null
  const [email, setEmail] = useState(() =>
    typeof routeState?.email === 'string' ? routeState.email : '',
  )
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(() =>
    typeof routeState?.notice === 'string' ? routeState.notice : '',
  )

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await login(email.trim(), password, rememberMe)
      session.signIn(result)
      navigate(result.onboardingCompleted ? '/home' : '/onboarding', { replace: true })
    } catch (loginError) {
      const message = getErrorMessage(loginError, '로그인하지 못했어요. 잠시 후 다시 시도해주세요.')
      // 소셜 가입 회원도 여기선 같은 401 이다 (#86) — 가입 방식은 숨기고 소셜 로그인을 떠올리게만 한다
      setError(
        loginError instanceof ApiError && loginError.code === 'UNAUTHORIZED'
          ? `${message}\n네이버 · 카카오 · 구글로 가입하셨다면 간편 로그인을 이용해주세요.`
          : message,
      )
    } finally {
      setBusy(false)
    }
  }

  function socialLogin(provider: SocialProvider) {
    setError('')
    setNotice('')
    try {
      startSocialLogin(provider, rememberMe)
    } catch (socialError) {
      setError(
        socialError instanceof Error ? socialError.message : '간편 로그인을 시작하지 못했어요.',
      )
    }
  }

  return (
    <form className="auth-form" onSubmit={submit} aria-busy={busy}>
      <AuthTabs active="login" />
      <Input
        label="이메일"
        name="email"
        type="email"
        autoComplete="username"
        value={email}
        onChange={(event) => setEmail(event.currentTarget.value)}
        required
      />
      <Input
        label="비밀번호"
        name="password"
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={(event) => setPassword(event.currentTarget.value)}
        required
      />
      <div className="auth-options">
        <Checkbox
          label="로그인 유지"
          checked={rememberMe}
          onChange={(event) => setRememberMe(event.currentTarget.checked)}
        />
        <Link to="/password-reset">비밀번호 찾기</Link>
      </div>
      <Button type="submit" disabled={busy}>
        {busy ? '로그인 중…' : '로그인'}
      </Button>
      <div className="auth-divider">
        <span className="auth-divider-line">
          <img src={divider} alt="" />
        </span>
        <span className="auth-divider-label">간편 로그인</span>
        <span className="auth-divider-line">
          <img src={divider} alt="" />
        </span>
      </div>
      <div className="auth-providers" aria-label="간편 로그인">
        {(
          [
            { id: 'google', name: 'Google', icon: googleIcon, style: 'google' },
            { id: 'kakao', name: '카카오', icon: kakaoIcon, style: 'kakao' },
            { id: 'naver', name: '네이버', icon: naverIcon, style: 'naver' },
          ] satisfies { id: SocialProvider; name: string; icon: string; style: string }[]
        ).map((provider) => (
          <Button
            key={provider.id}
            variant="secondary"
            disabled={busy}
            onClick={() => socialLogin(provider.id)}
          >
            <span className={'auth-provider-icon auth-provider-icon--' + provider.style}>
              {provider.style === 'naver' ? (
                <svg viewBox="14 14 20 20" width="20" height="20" aria-hidden="true">
                  <filter id="naver-transparent-icon" colorInterpolationFilters="sRGB">
                    <feColorMatrix
                      type="matrix"
                      values="0 0 0 0 0.0118  0 0 0 0 0.6627  0 0 0 0 0.302  -1 0 0 0 1"
                    />
                  </filter>
                  <image
                    href={provider.icon}
                    width="48"
                    height="48"
                    filter="url(#naver-transparent-icon)"
                  />
                </svg>
              ) : (
                <img src={provider.icon} alt="" />
              )}
            </span>
            {provider.name}로 계속하기
          </Button>
        ))}
      </div>
      <p className="auth-prompt">
        처음이신가요? <Link to="/signup">회원가입</Link>
      </p>
      {error && (
        <p
          className="auth-inline-message auth-inline-message--error whitespace-pre-line"
          role="alert"
        >
          {error}
        </p>
      )}
      {notice && (
        <p className="auth-inline-message" role="status">
          {notice}
        </p>
      )}
    </form>
  )
}
