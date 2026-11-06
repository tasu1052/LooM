import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  buildAuthorizeUrl,
  consumeSocialRemember,
  consumeSocialState,
  isSocialProvider,
} from './socialLogin'

describe('socialLogin', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_KAKAO_CLIENT_ID', 'kakao-id')
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'google-id')
    vi.stubEnv('VITE_NAVER_CLIENT_ID', 'naver-id')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    sessionStorage.clear()
  })

  it('redirect_uri 를 BE 와 같은 형식으로 만든다', () => {
    const url = new URL(buildAuthorizeUrl('kakao', 's1', 'http://localhost:5173'))

    expect(url.origin + url.pathname).toBe('https://kauth.kakao.com/oauth/authorize')
    expect(url.searchParams.get('client_id')).toBe('kakao-id')
    expect(url.searchParams.get('redirect_uri')).toBe('http://localhost:5173/oauth/callback/kakao')
    expect(url.searchParams.get('state')).toBe('s1')
    expect(url.searchParams.get('response_type')).toBe('code')
  })

  it('구글만 scope 를 보낸다', () => {
    const google = new URL(buildAuthorizeUrl('google', 's', 'https://loom.ai.kr'))
    const naver = new URL(buildAuthorizeUrl('naver', 's', 'https://loom.ai.kr'))

    expect(google.searchParams.get('scope')).toBe('openid email profile')
    expect(naver.searchParams.has('scope')).toBe(false)
  })

  it('client id 가 없으면 이동하지 않고 오류를 낸다', () => {
    vi.stubEnv('VITE_NAVER_CLIENT_ID', '')

    expect(() => buildAuthorizeUrl('naver', 's', 'https://loom.ai.kr')).toThrow(
      '간편 로그인 설정을 확인해주세요.',
    )
  })

  it('state 는 한 번만 꺼낼 수 있다', () => {
    sessionStorage.setItem('loom.oauth.state', 's1')

    expect(consumeSocialState()).toBe('s1')
    expect(consumeSocialState()).toBeNull()
  })

  it('로그인 유지 선택은 한 번만 꺼낼 수 있고 없으면 false 다', () => {
    sessionStorage.setItem('loom.oauth.remember', 'true')

    expect(consumeSocialRemember()).toBe(true)
    expect(consumeSocialRemember()).toBe(false)
  })

  it('지원하는 제공자만 통과시킨다', () => {
    expect(isSocialProvider('naver')).toBe(true)
    expect(isSocialProvider('apple')).toBe(false)
    expect(isSocialProvider(undefined)).toBe(false)
  })
})
