import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { StrictMode } from 'react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { OAuthCallbackEntry } from './OAuthCallbackEntry'
import { session } from '../../../shared/auth/session'

const fetchMock = vi.fn<typeof fetch>()

function Landed({ name }: { name: string }) {
  const location = useLocation()
  return (
    <>
      <h1>{name}</h1>
      <p data-testid="route-state">{JSON.stringify(location.state)}</p>
    </>
  )
}

function open(path: string) {
  render(
    <StrictMode>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/oauth/callback/:provider" element={<OAuthCallbackEntry />} />
          <Route path="/login" element={<Landed name="로그인" />} />
          <Route path="/home" element={<Landed name="홈" />} />
          <Route path="/onboarding" element={<Landed name="온보딩" />} />
          <Route path="/signup/social" element={<Landed name="소셜 가입" />} />
        </Routes>
      </MemoryRouter>
    </StrictMode>,
  )
}

function ok(data: unknown) {
  return Response.json({ data })
}

function routeState() {
  return screen.getByTestId('route-state').textContent
}

describe('OAuthCallbackEntry', () => {
  beforeEach(() => {
    session.signOut()
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
    sessionStorage.setItem('loom.oauth.state', 's1')
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    sessionStorage.clear()
    session.signOut()
  })

  it('LOGIN 이면 세션을 저장하고 홈으로 간다. code 는 한 번만 보낸다', async () => {
    fetchMock.mockResolvedValue(
      ok({ status: 'LOGIN', accessToken: 't', expiresIn: 1800, onboardingCompleted: true }),
    )

    open('/oauth/callback/kakao?code=c1&state=s1')

    expect(await screen.findByRole('heading', { name: '홈' })).toBeTruthy()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]
    expect(String(url)).toContain('/auth/oauth/kakao')
    expect(init?.credentials).toBe('include')
    expect(JSON.parse(String(init?.body))).toEqual({ code: 'c1', state: 's1', rememberMe: false })
    expect(session.getSnapshot().accessToken).toBe('t')
  })

  it('로그인 유지 선택을 AUTH-08 과 가입 화면으로 넘긴다', async () => {
    sessionStorage.setItem('loom.oauth.remember', 'true')
    fetchMock.mockResolvedValue(
      ok({ status: 'SIGNUP_REQUIRED', signupToken: 'tk', email: 'a@b.c', suggestedUsername: null }),
    )

    open('/oauth/callback/kakao?code=c1&state=s1')

    expect(await screen.findByRole('heading', { name: '소셜 가입' })).toBeTruthy()
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body)).rememberMe).toBe(true)
    expect(routeState()).toContain('"rememberMe":true')
    expect(sessionStorage.getItem('loom.oauth.remember')).toBeNull()
  })

  it('온보딩 전이면 온보딩으로 간다', async () => {
    fetchMock.mockResolvedValue(
      ok({ status: 'LOGIN', accessToken: 't', expiresIn: 1800, onboardingCompleted: false }),
    )

    open('/oauth/callback/google?code=c1&state=s1')

    expect(await screen.findByRole('heading', { name: '온보딩' })).toBeTruthy()
  })

  it('SIGNUP_REQUIRED 면 번호표를 주소가 아닌 화면 state 로 넘긴다', async () => {
    fetchMock.mockResolvedValue(
      ok({
        status: 'SIGNUP_REQUIRED',
        signupToken: 'tk',
        email: 'a@b.c',
        suggestedUsername: '루미',
      }),
    )

    open('/oauth/callback/kakao?code=c1&state=s1')

    expect(await screen.findByRole('heading', { name: '소셜 가입' })).toBeTruthy()
    expect(routeState()).toContain('"signupToken":"tk"')
    expect(session.getSnapshot().accessToken).toBeNull()
  })

  it('state 가 다르면 요청하지 않고 로그인 화면에서 안내한다', async () => {
    open('/oauth/callback/kakao?code=c1&state=forged')

    expect(await screen.findByRole('heading', { name: '로그인' })).toBeTruthy()
    expect(routeState()).toContain('다시 시도해주세요')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('제공자 화면에서 취소하면 안내 없이 로그인 화면으로 간다', async () => {
    open('/oauth/callback/kakao?error=access_denied&state=s1')

    expect(await screen.findByRole('heading', { name: '로그인' })).toBeTruthy()
    expect(routeState()).toBe('null')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('409 면 서버 문구를 로그인 화면에 보여준다', async () => {
    fetchMock.mockResolvedValue(
      Response.json(
        { error: { code: 'EMAIL_ALREADY_EXISTS', message: '이미 카카오로 가입된 이메일이에요' } },
        { status: 409 },
      ),
    )

    open('/oauth/callback/google?code=c1&state=s1')

    await waitFor(() => expect(routeState()).toContain('이미 카카오로 가입된 이메일이에요'))
  })

  it('탈퇴 회원 401 에 이메일 · 비밀번호 문구를 쓰지 않는다', async () => {
    fetchMock.mockResolvedValue(
      Response.json({ error: { code: 'UNAUTHORIZED', message: 'x' } }, { status: 401 }),
    )

    open('/oauth/callback/kakao?code=c1&state=s1')

    await waitFor(() => expect(routeState()).toContain('로그인할 수 없는 계정이에요'))
  })
})
