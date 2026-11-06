export type SocialProvider = 'kakao' | 'google' | 'naver'

// 값은 공개되는 client id 뿐이다. secret 은 BE 환경변수에만 둔다.
const STATE_KEY = 'loom.oauth.state'
const REMEMBER_KEY = 'loom.oauth.remember'

const AUTHORIZE_URLS: Record<SocialProvider, string> = {
  kakao: 'https://kauth.kakao.com/oauth/authorize',
  google: 'https://accounts.google.com/o/oauth2/v2/auth',
  naver: 'https://nid.naver.com/oauth2.0/authorize',
}

function clientId(provider: SocialProvider): string | undefined {
  switch (provider) {
    case 'kakao':
      return import.meta.env.VITE_KAKAO_CLIENT_ID
    case 'google':
      return import.meta.env.VITE_GOOGLE_CLIENT_ID
    case 'naver':
      return import.meta.env.VITE_NAVER_CLIENT_ID
  }
}

export function isSocialProvider(value: string | undefined): value is SocialProvider {
  return value === 'kakao' || value === 'google' || value === 'naver'
}

// BE 의 loom.oauth.redirect-base-uri 와 글자 하나까지 같아야 한다 (docs/api/auth-social.md).
export function buildAuthorizeUrl(provider: SocialProvider, state: string, origin: string) {
  const id = clientId(provider)
  if (!id) throw new Error('간편 로그인 설정을 확인해주세요.')
  const url = new URL(AUTHORIZE_URLS[provider])
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('client_id', id)
  url.searchParams.set('redirect_uri', `${origin}/oauth/callback/${provider}`)
  url.searchParams.set('state', state)
  if (provider === 'google') url.searchParams.set('scope', 'openid email profile')
  return url.toString()
}

export function startSocialLogin(provider: SocialProvider, rememberMe: boolean) {
  const state = crypto.randomUUID()
  const url = buildAuthorizeUrl(provider, state, window.location.origin)
  sessionStorage.setItem(STATE_KEY, state)
  sessionStorage.setItem(REMEMBER_KEY, String(rememberMe))
  window.location.assign(url)
}

// 한 번 꺼내면 지운다. 같은 콜백 주소를 다시 열어도 AUTH-08 을 부르지 않는다.
export function consumeSocialState() {
  const state = sessionStorage.getItem(STATE_KEY)
  sessionStorage.removeItem(STATE_KEY)
  return state
}

// 제공자 화면을 다녀오면 화면 상태가 사라져서, 로그인 유지 선택을 저장해 두었다가 꺼낸다.
export function consumeSocialRemember() {
  const remember = sessionStorage.getItem(REMEMBER_KEY) === 'true'
  sessionStorage.removeItem(REMEMBER_KEY)
  return remember
}
