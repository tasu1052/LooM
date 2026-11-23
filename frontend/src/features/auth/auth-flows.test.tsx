import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router'
import { AppRouter } from '../../app/router'
import { AuthProvider } from '../../app/providers/AuthProvider'
import { session } from '../../shared/auth/session'

const fetchMock = vi.fn<typeof fetch>()

function open(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </MemoryRouter>,
  )
}

function response(data: unknown, status = 200) {
  return Response.json({ data }, { status })
}

function requestBody(index: number) {
  return JSON.parse(String(fetchMock.mock.calls[index][1]?.body)) as Record<string, unknown>
}

beforeEach(() => {
  session.signOut()
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  cleanup()
  session.signOut()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('인증 화면 API 흐름', () => {
  // 회원가입 한시 중단 (SignupEntry SIGNUP_PAUSED). 다시 열 때 skip 을 푼다
  it.skip('가입 후 자동 로그인 없이 새 로그인으로 온보딩에 진입한다', async () => {
    fetchMock
      .mockResolvedValueOnce(response({ expiresIn: 300 }, 202))
      .mockResolvedValueOnce(response({ verificationToken: 'signup-verification', expiresIn: 600 }))
      .mockResolvedValueOnce(response({ userId: 7 }, 201))
      .mockResolvedValueOnce(
        response({
          accessToken: 'registered-user-token',
          expiresIn: 1800,
          onboardingCompleted: false,
        }),
      )
    open('/signup')

    fireEvent.change(await screen.findByLabelText('아이디 (이메일)'), {
      target: { value: 'minwoo@example.com' },
    })
    fireEvent.click(screen.getByRole('button', { name: '인증번호 받기' }))
    expect(await screen.findByText('인증번호를 보냈어요. 이메일을 확인해주세요.')).toBeDefined()
    fireEvent.change(screen.getByLabelText('인증번호'), { target: { value: '123456' } })
    fireEvent.click(screen.getByRole('button', { name: '인증 확인' }))
    expect(await screen.findByText('이메일 인증을 완료했어요.')).toBeDefined()

    fireEvent.change(screen.getByLabelText('비밀번호'), { target: { value: 'loom1234' } })
    fireEvent.change(screen.getByLabelText('비밀번호 확인'), { target: { value: 'loom1234' } })
    fireEvent.change(screen.getByLabelText('닉네임'), { target: { value: '민우' } })
    fireEvent.click(screen.getByRole('radio', { name: '여성' }))
    fireEvent.click(screen.getByRole('radio', { name: '20대 초반' }))
    fireEvent.click(screen.getByRole('checkbox', { name: '이용약관에 동의합니다 (필수)' }))
    fireEvent.click(
      screen.getByRole('checkbox', { name: '개인정보 수집 · 이용에 동의합니다 (필수)' }),
    )
    fireEvent.click(screen.getByRole('button', { name: '가입하고 취향 엮기 시작' }))

    expect(await screen.findByText('회원가입이 완료됐어요. 로그인해주세요.')).toBeDefined()
    expect(session.getSnapshot().status).toBe('anonymous')
    fireEvent.change(screen.getByLabelText('비밀번호'), { target: { value: 'loom1234' } })
    fireEvent.click(screen.getByRole('button', { name: '로그인' }))
    expect(await screen.findByRole('heading', { name: '기본 정보를 알려주세요' })).toBeDefined()
    expect(session.getSnapshot()).toMatchObject({
      status: 'authenticated',
      accessToken: 'registered-user-token',
      onboardingCompleted: false,
    })
    expect(fetchMock).toHaveBeenCalledTimes(4)
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      '/api/auth/email-verifications',
      '/api/auth/email-verifications/confirm',
      '/api/auth/signup',
      '/api/auth/login',
    ])
    expect(requestBody(0)).toEqual({ email: 'minwoo@example.com', purpose: 'SIGNUP' })
    expect(requestBody(1)).toEqual({
      email: 'minwoo@example.com',
      purpose: 'SIGNUP',
      code: '123456',
    })
    expect(requestBody(2)).toEqual({
      email: 'minwoo@example.com',
      password: 'loom1234',
      username: '민우',
      gender: 'FEMALE',
      ageGroup: 'EARLY_TWENTIES',
      termsAgreed: true,
      verificationToken: 'signup-verification',
    })
    expect(requestBody(3)).toEqual({
      email: 'minwoo@example.com',
      password: 'loom1234',
      rememberMe: false,
    })
    expect(fetchMock.mock.calls[3][1]?.credentials).toBe('include')
    for (const [, init] of fetchMock.mock.calls) {
      expect(new Headers(init?.headers).has('Authorization')).toBe(false)
    }
  })

  it('로그인 결과의 onboardingCompleted에 따라 보호 경로로 분기한다', async () => {
    fetchMock.mockResolvedValueOnce(
      response({ accessToken: 'onboarding-token', expiresIn: 1800, onboardingCompleted: false }),
    )
    open('/login')
    fireEvent.change(await screen.findByLabelText('이메일'), {
      target: { value: 'minwoo@example.com' },
    })
    fireEvent.change(screen.getByLabelText('비밀번호'), { target: { value: 'loom1234' } })
    fireEvent.click(screen.getByRole('button', { name: '로그인' }))

    expect(await screen.findByRole('heading', { name: '기본 정보를 알려주세요' })).toBeDefined()
    expect(session.getSnapshot()).toMatchObject({
      status: 'authenticated',
      accessToken: 'onboarding-token',
      onboardingCompleted: false,
    })
    expect(requestBody(0)).toEqual({
      email: 'minwoo@example.com',
      password: 'loom1234',
      rememberMe: false,
    })
    expect(new Headers(fetchMock.mock.calls[0][1]?.headers).has('Authorization')).toBe(false)
  })

  it('로그인 유지를 체크하면 rememberMe 를 true 로 보낸다', async () => {
    fetchMock.mockResolvedValueOnce(
      response({ accessToken: 'home-token', expiresIn: 1800, onboardingCompleted: true }),
    )
    open('/login')

    fireEvent.change(await screen.findByLabelText('이메일'), {
      target: { value: 'minwoo@example.com' },
    })
    fireEvent.change(screen.getByLabelText('비밀번호'), { target: { value: 'loom1234' } })
    const keepLogin = screen.getByRole('checkbox', { name: '로그인 유지' })
    expect((keepLogin as HTMLInputElement).checked).toBe(false)
    fireEvent.click(keepLogin)
    fireEvent.click(screen.getByRole('button', { name: '로그인' }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(requestBody(0).rememberMe).toBe(true)
  })

  it('온보딩 완료 계정은 로그인 후 홈으로 이동한다', async () => {
    fetchMock.mockResolvedValueOnce(
      response({ accessToken: 'home-token', expiresIn: 1800, onboardingCompleted: true }),
    )
    open('/login')
    fireEvent.change(await screen.findByLabelText('이메일'), {
      target: { value: 'minwoo@example.com' },
    })
    fireEvent.change(screen.getByLabelText('비밀번호'), { target: { value: 'loom1234' } })
    fireEvent.click(screen.getByRole('button', { name: '로그인' }))

    expect(await screen.findByRole('heading', { name: /오늘은 어떤 룩을/ })).toBeDefined()
    expect(session.getSnapshot()).toMatchObject({
      status: 'authenticated',
      accessToken: 'home-token',
      onboardingCompleted: true,
    })
  })

  it('로그인 401은 세션을 지우지 않고 한글 자격 증명 오류를 표시한다', async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json(
        { error: { code: 'UNAUTHORIZED', message: 'Unauthorized' }, requestId: 'auth-401' },
        { status: 401 },
      ),
    )
    open('/login')
    fireEvent.change(await screen.findByLabelText('이메일'), {
      target: { value: 'minwoo@example.com' },
    })
    fireEvent.change(screen.getByLabelText('비밀번호'), { target: { value: 'incorrect1' } })
    fireEvent.click(screen.getByRole('button', { name: '로그인' }))

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('이메일 또는 비밀번호를 확인해주세요.')
    // 소셜 가입 회원도 같은 401 이라 간편 로그인을 안내한다 (가입 방식은 알려주지 않음)
    expect(alert.textContent).toContain('간편 로그인을 이용해주세요.')
    expect(session.getSnapshot().status).toBe('anonymous')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('코드를 확인한 뒤 이메일을 바꾸면 확인 토큰과 가입 진행 상태를 폐기한다', async () => {
    fetchMock
      .mockResolvedValueOnce(response({ expiresIn: 300 }, 202))
      .mockResolvedValueOnce(response({ verificationToken: 'old-email-token', expiresIn: 600 }))
    open('/signup')
    const email = await screen.findByLabelText('아이디 (이메일)')
    fireEvent.change(email, { target: { value: 'first@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: '인증번호 받기' }))
    await screen.findByText('인증번호를 보냈어요. 이메일을 확인해주세요.')
    fireEvent.change(screen.getByLabelText('인증번호'), { target: { value: '123456' } })
    fireEvent.click(screen.getByRole('button', { name: '인증 확인' }))
    await screen.findByText('이메일 인증을 완료했어요.')

    fireEvent.change(email, { target: { value: 'second@example.com' } })
    // 입력칸은 인증 전에도 열려 있고, 가입 버튼만 다시 잠긴다
    expect(screen.getByLabelText('비밀번호').hasAttribute('disabled')).toBe(false)
    expect(
      screen.getByRole('button', { name: '가입하고 취향 엮기 시작' }).hasAttribute('disabled'),
    ).toBe(true)
    expect(screen.getByRole('button', { name: '인증번호 받기' })).toBeDefined()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('비밀번호 찾기는 PASSWORD_RESET 인증 토큰으로 204 재설정 후 로그인으로 안내한다', async () => {
    fetchMock
      .mockResolvedValueOnce(response({ expiresIn: 300 }, 202))
      .mockResolvedValueOnce(response({ verificationToken: 'reset-verification', expiresIn: 600 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
    open('/password-reset')
    fireEvent.change(await screen.findByLabelText('이메일'), {
      target: { value: 'minwoo@example.com' },
    })
    fireEvent.click(screen.getByRole('button', { name: '인증번호 받기' }))
    await screen.findByText('인증번호를 보냈어요. 이메일을 확인해주세요.')
    fireEvent.change(screen.getByLabelText('인증번호'), { target: { value: '654321' } })
    fireEvent.click(screen.getByRole('button', { name: '인증 확인' }))
    await screen.findByText('이메일 인증을 완료했어요.')
    fireEvent.change(screen.getByLabelText('새 비밀번호'), { target: { value: 'newpass123' } })
    fireEvent.change(screen.getByLabelText('새 비밀번호 확인'), {
      target: { value: 'newpass123' },
    })
    fireEvent.click(screen.getByRole('button', { name: '비밀번호 변경' }))

    expect(
      await screen.findByText('비밀번호를 변경했어요. 새 비밀번호로 로그인해주세요.'),
    ).toBeDefined()
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      '/api/auth/email-verifications',
      '/api/auth/email-verifications/confirm',
      '/api/auth/password-reset',
    ])
    expect(requestBody(0)).toEqual({ email: 'minwoo@example.com', purpose: 'PASSWORD_RESET' })
    expect(requestBody(2)).toEqual({
      email: 'minwoo@example.com',
      verificationToken: 'reset-verification',
      newPassword: 'newpass123',
    })
    for (const [, init] of fetchMock.mock.calls) {
      expect(new Headers(init?.headers).has('Authorization')).toBe(false)
    }
  })

  it('인증번호 재요청은 60초 동안 막는다', async () => {
    fetchMock.mockResolvedValueOnce(response({ expiresIn: 300 }, 202))
    open('/signup')
    fireEvent.change(await screen.findByLabelText('아이디 (이메일)'), {
      target: { value: 'minwoo@example.com' },
    })
    fireEvent.click(screen.getByRole('button', { name: '인증번호 받기' }))
    await screen.findByText('인증번호를 보냈어요. 이메일을 확인해주세요.')
    const resendButton = screen.getByRole('button', { name: /초 후 재요청/ })
    expect(resendButton.hasAttribute('disabled')).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('인증번호 확인 오류를 인증번호 입력란 아래에 표시한다', async () => {
    fetchMock
      .mockResolvedValueOnce(response({ expiresIn: 300 }, 202))
      .mockResolvedValueOnce(
        Response.json({ error: { code: 'VERIFICATION_FAILED' } }, { status: 400 }),
      )
    open('/signup')
    fireEvent.change(await screen.findByLabelText('아이디 (이메일)'), {
      target: { value: 'test@example.com' },
    })
    fireEvent.click(screen.getByRole('button', { name: '인증번호 받기' }))
    fireEvent.change(await screen.findByLabelText('인증번호'), { target: { value: '123456' } })
    fireEvent.click(screen.getByRole('button', { name: '인증 확인' }))
    const alert = await screen.findByRole('alert')
    expect(alert.closest('.auth-verification-fields')).not.toBeNull()
    expect(
      screen.getByLabelText('인증번호').compareDocumentPosition(alert) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('회원가입에서 약관을 새 창으로 확인할 수 있다', async () => {
    open('/signup')
    const terms = await screen.findByRole('link', { name: '이용약관 보기' })
    const privacy = screen.getByRole('link', { name: '개인정보 처리방침 보기' })
    expect(terms.getAttribute('href')).toBe('/terms')
    expect(privacy.getAttribute('href')).toBe('/privacy')
    expect(terms.getAttribute('target')).toBe('_blank')
    expect(privacy.getAttribute('target')).toBe('_blank')
  })

  it('API의 RATE_LIMITED를 한글로 안내한다', async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json(
        { error: { code: 'RATE_LIMITED', message: 'Rate limited' }, requestId: 'auth-429' },
        { status: 429 },
      ),
    )
    open('/signup')
    fireEvent.change(await screen.findByLabelText('아이디 (이메일)'), {
      target: { value: 'minwoo@example.com' },
    })
    fireEvent.click(screen.getByRole('button', { name: '인증번호 받기' }))
    expect((await screen.findByRole('alert')).textContent).toContain(
      '요청이 너무 많아요. 잠시 후 다시 시도해주세요.',
    )
  })
})
