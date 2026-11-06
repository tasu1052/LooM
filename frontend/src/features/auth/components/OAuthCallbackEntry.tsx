import { useEffect, useRef } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { ApiError } from '../../../shared/api/apiError'
import { getErrorMessage } from '../../../shared/api/errorMessages'
import { session } from '../../../shared/auth/session'
import { Spinner } from '../../../shared/ui/Spinner'
import { loginWithOAuth } from '../api'
import { consumeSocialRemember, consumeSocialState, isSocialProvider } from '../socialLogin'

const STATE_MISMATCH_NOTICE = '로그인 요청을 확인하지 못했어요. 다시 시도해주세요.'

function failureNotice(error: unknown) {
  // 공통 문구는 "이메일 또는 비밀번호"라서 소셜 로그인에 맞지 않는다.
  if (error instanceof ApiError && error.status === 401) return '로그인할 수 없는 계정이에요.'
  return getErrorMessage(error, '소셜 로그인에 실패했어요. 다시 시도해주세요.')
}

export function OAuthCallbackEntry() {
  const { provider } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  // code 는 일회용이다. StrictMode 의 이펙트 재실행으로 두 번 보내지 않는다.
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true

    const toLogin = (notice?: string) =>
      navigate('/login', { replace: true, state: notice ? { notice } : null })

    const savedState = consumeSocialState()
    const rememberMe = consumeSocialRemember()
    if (!isSocialProvider(provider) || params.get('error')) {
      toLogin()
      return
    }
    const code = params.get('code')
    const state = params.get('state')
    if (!code || !state || state !== savedState) {
      toLogin(STATE_MISMATCH_NOTICE)
      return
    }

    loginWithOAuth(provider, code, state, rememberMe)
      .then((result) => {
        if (result.status === 'LOGIN') {
          session.signIn(result)
          navigate(result.onboardingCompleted ? '/home' : '/onboarding', { replace: true })
          return
        }
        // signupToken 은 주소에 넣지 않고 화면 state 로만 넘긴다.
        navigate('/signup/social', {
          replace: true,
          state: {
            signupToken: result.signupToken,
            email: result.email,
            suggestedUsername: result.suggestedUsername,
            rememberMe,
          },
        })
      })
      .catch((error: unknown) => toLogin(failureNotice(error)))
  }, [navigate, params, provider])

  return <Spinner label="로그인하고 있어요" className="min-h-dvh" />
}
