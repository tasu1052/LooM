import { Navigate, useLocation, useNavigate } from 'react-router'
import { ApiError } from '../../../shared/api/apiError'
import { session } from '../../../shared/auth/session'
import { signupWithOAuth } from '../api'
import { SocialSignupEntry, type SocialSignupInput } from './SocialSignupEntry'

type SignupRouteState = {
  signupToken?: unknown
  email?: unknown
  suggestedUsername?: unknown
  rememberMe?: unknown
}

export function SocialSignupFlow() {
  const location = useLocation()
  const navigate = useNavigate()
  const routeState = location.state as SignupRouteState | null
  const signupToken = routeState?.signupToken

  if (typeof signupToken !== 'string' || !signupToken) return <Navigate to="/login" replace />

  async function complete(input: SocialSignupInput) {
    try {
      const result = await signupWithOAuth({
        signupToken: signupToken as string,
        rememberMe: routeState?.rememberMe === true,
        ...input,
      })
      session.signIn(result)
      navigate('/onboarding', { replace: true })
    } catch (error) {
      if (error instanceof ApiError && error.code === 'OAUTH_SIGNUP_TOKEN_INVALID') {
        navigate('/login', {
          replace: true,
          state: { notice: '시간이 지나 다시 로그인해 주세요.' },
        })
        return
      }
      throw error
    }
  }

  return (
    <SocialSignupEntry
      onComplete={complete}
      email={typeof routeState?.email === 'string' ? routeState.email : undefined}
      initialUsername={
        typeof routeState?.suggestedUsername === 'string' ? routeState.suggestedUsername : ''
      }
    />
  )
}
