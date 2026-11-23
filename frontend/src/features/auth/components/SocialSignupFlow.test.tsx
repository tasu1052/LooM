import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SocialSignupFlow } from './SocialSignupFlow'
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

function open(state: unknown) {
  render(
    <MemoryRouter initialEntries={[{ pathname: '/signup/social', state }]}>
      <Routes>
        <Route path="/signup/social" element={<SocialSignupFlow />} />
        <Route path="/login" element={<Landed name="로그인" />} />
        <Route path="/onboarding" element={<Landed name="온보딩" />} />
      </Routes>
    </MemoryRouter>,
  )
}

function submitForm() {
  fireEvent.click(screen.getByRole('radio', { name: '여성' }))
  fireEvent.click(screen.getByRole('radio', { name: '20대 초반' }))
  fireEvent.click(screen.getByRole('checkbox', { name: '이용약관에 동의합니다 (필수)' }))
  fireEvent.click(
    screen.getByRole('checkbox', { name: '개인정보 수집 · 이용에 동의합니다 (필수)' }),
  )
  fireEvent.click(screen.getByRole('button', { name: '가입 완료' }))
}

const signupState = { signupToken: 'tk', email: 'a@b.c', suggestedUsername: '루미' }

describe('SocialSignupFlow', () => {
  beforeEach(() => {
    session.signOut()
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    session.signOut()
  })

  // 회원가입 한시 중단 (SocialSignupEntry SIGNUP_PAUSED). 다시 열 때 skip 을 푼다
  it.skip('가입하면 로그인하고 온보딩으로 간다', async () => {
    fetchMock.mockResolvedValue(
      Response.json(
        { data: { accessToken: 't', expiresIn: 1800, onboardingCompleted: false } },
        { status: 201 },
      ),
    )
    open(signupState)

    expect((screen.getByLabelText('닉네임') as HTMLInputElement).value).toBe('루미')
    expect(screen.getByText('가입 이메일: a@b.c')).toBeTruthy()
    submitForm()

    expect(await screen.findByRole('heading', { name: '온보딩' })).toBeTruthy()
    const [url, init] = fetchMock.mock.calls[0]
    expect(String(url)).toContain('/auth/oauth/signup')
    expect(init?.credentials).toBe('include')
    expect(JSON.parse(String(init?.body))).toEqual({
      signupToken: 'tk',
      username: '루미',
      gender: 'FEMALE',
      ageGroup: 'EARLY_TWENTIES',
      termsAgreed: true,
      rememberMe: false,
    })
    expect(session.getSnapshot().accessToken).toBe('t')
  })

  // 회원가입 한시 중단 (SocialSignupEntry SIGNUP_PAUSED). 다시 열 때 skip 을 푼다
  it.skip('로그인 유지를 선택했으면 AUTH-09 에 전달한다', async () => {
    fetchMock.mockResolvedValue(
      Response.json(
        { data: { accessToken: 't', expiresIn: 1800, onboardingCompleted: false } },
        { status: 201 },
      ),
    )
    open({ ...signupState, rememberMe: true })

    submitForm()

    expect(await screen.findByRole('heading', { name: '온보딩' })).toBeTruthy()
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body)).rememberMe).toBe(true)
  })

  it('닉네임을 X 버튼으로 한 번에 지운다', () => {
    open(signupState)

    fireEvent.click(screen.getByRole('button', { name: '닉네임 지우기' }))

    expect((screen.getByLabelText('닉네임') as HTMLInputElement).value).toBe('')
    expect(screen.queryByRole('button', { name: '닉네임 지우기' })).toBeNull()
  })

  it('번호표 없이 들어오면 로그인 화면으로 보낸다', async () => {
    open(null)

    expect(await screen.findByRole('heading', { name: '로그인' })).toBeTruthy()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  // 회원가입 한시 중단 (SocialSignupEntry SIGNUP_PAUSED). 다시 열 때 skip 을 푼다
  it.skip('번호표가 만료되면 안내와 함께 로그인 화면으로 보낸다', async () => {
    fetchMock.mockResolvedValue(
      Response.json(
        { error: { code: 'OAUTH_SIGNUP_TOKEN_INVALID', message: 'x' } },
        { status: 400 },
      ),
    )
    open(signupState)

    submitForm()

    await waitFor(() =>
      expect(screen.getByTestId('route-state').textContent).toContain('시간이 지나'),
    )
  })

  // 회원가입 한시 중단 (SocialSignupEntry SIGNUP_PAUSED). 다시 열 때 skip 을 푼다
  it.skip('이미 가입된 이메일이면 폼에 오류를 보여주고 남는다', async () => {
    fetchMock.mockResolvedValue(
      Response.json(
        { error: { code: 'EMAIL_ALREADY_EXISTS', message: '이미 가입된 이메일입니다.' } },
        { status: 409 },
      ),
    )
    open(signupState)

    submitForm()

    expect((await screen.findByRole('alert')).textContent).toContain('이미 가입된 이메일입니다.')
  })
})
