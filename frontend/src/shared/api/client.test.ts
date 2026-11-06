import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { session } from '../auth/session'
import { apiRequest } from './client'

const fetchMock = vi.fn<typeof fetch>()
const login = (accessToken = 'test-access', onboardingCompleted = true) => {
  session.signIn({ accessToken, expiresIn: 1800, onboardingCompleted })
}
const failure = (status: number, code: string) =>
  Response.json(
    {
      error: { code, message: '실패', fields: [{ field: 'email', reason: '형식 오류' }] },
      requestId: 'request-1',
    },
    { status },
  )

beforeEach(() => {
  session.signOut()
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => {
  vi.unstubAllGlobals()
  session.signOut()
  vi.useRealTimers()
})

describe('공통 API client', () => {
  it('Bearer와 JSON 요청을 보내고 data를 해제한다', async () => {
    login()
    fetchMock.mockResolvedValue(Response.json({ data: { id: 1 } }))
    await expect(
      apiRequest('/users', { method: 'PATCH', json: { username: 'loom' } }),
    ).resolves.toEqual({ id: 1 })
    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/users')
    expect(new Headers(options?.headers).get('Authorization')).toBe('Bearer test-access')
    expect(new Headers(options?.headers).get('Content-Type')).toBe('application/json')
    expect(options?.body).toBe('{"username":"loom"}')
  })

  it('204는 JSON 파싱 없이 종료한다', async () => {
    login()
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }))
    await expect(apiRequest('/users/password', { method: 'PUT' })).resolves.toBeUndefined()
  })

  it('보호 API와 재발급이 401이면 세션을 지운다', async () => {
    login()
    fetchMock.mockResolvedValue(failure(401, 'UNAUTHORIZED'))
    await expect(apiRequest('/users')).rejects.toMatchObject({
      status: 401,
      code: 'UNAUTHORIZED',
      requestId: 'request-1',
    })
    expect(session.getSnapshot().status).toBe('anonymous')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('공개 로그인 API의 401은 세션 전역 처리와 구분한다', async () => {
    login()
    fetchMock.mockResolvedValue(failure(401, 'UNAUTHORIZED'))
    await expect(apiRequest('/auth/login', { auth: false, method: 'POST' })).rejects.toMatchObject({
      status: 401,
    })
    expect(session.getSnapshot().status).toBe('authenticated')
    expect(new Headers(fetchMock.mock.calls[0][1]?.headers).has('Authorization')).toBe(false)
  })

  it('온보딩 403만 미완료 상태로 반영하고 다른 403은 유지한다', async () => {
    login()
    fetchMock
      .mockResolvedValueOnce(failure(403, 'FORBIDDEN'))
      .mockResolvedValueOnce(failure(403, 'ONBOARDING_REQUIRED'))
    await expect(apiRequest('/users')).rejects.toMatchObject({ code: 'FORBIDDEN' })
    expect(session.getSnapshot().onboardingCompleted).toBe(true)
    await expect(apiRequest('/recommendations')).rejects.toMatchObject({
      code: 'ONBOARDING_REQUIRED',
    })
    expect(session.getSnapshot()).toMatchObject({
      status: 'authenticated',
      onboardingCompleted: false,
    })
  })

  it('이전 세션의 늦은 401과 403이 새 계정 상태를 변경하지 않는다', async () => {
    for (const [status, code] of [
      [401, 'UNAUTHORIZED'],
      [403, 'ONBOARDING_REQUIRED'],
    ] as const) {
      login('old-token')
      let finish!: (response: Response) => void
      fetchMock.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finish = resolve
          }),
      )
      const request = apiRequest('/users')
      login('new-token')
      finish(failure(status, code))
      await expect(request).rejects.toMatchObject({ status })
      expect(session.getSnapshot()).toMatchObject({
        accessToken: 'new-token',
        onboardingCompleted: true,
      })
    }
  })

  it('입력 오류 필드와 requestId를 보존한다', async () => {
    fetchMock.mockResolvedValue(failure(400, 'VALIDATION_ERROR'))
    await expect(apiRequest('/auth/signup', { auth: false })).rejects.toMatchObject({
      fields: [{ field: 'email', reason: '형식 오류' }],
      requestId: 'request-1',
    })
  })

  it('만료된 토큰은 재발급을 시도하고 외부 URL은 거부한다', async () => {
    vi.useFakeTimers()
    login()
    fetchMock.mockResolvedValue(failure(401, 'UNAUTHORIZED'))
    vi.advanceTimersByTime(1800_001)
    await expect(apiRequest('/users')).rejects.toMatchObject({ status: 401 })
    await expect(apiRequest('https://example.com', { auth: false })).rejects.toThrow()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('비JSON 오류와 잘못된 성공 래퍼를 안전하게 처리한다', async () => {
    fetchMock.mockResolvedValueOnce(new Response('<html>실패</html>', { status: 502 }))
    await expect(apiRequest('/auth/login', { auth: false })).rejects.toMatchObject({
      status: 502,
      fields: [],
    })
    fetchMock.mockResolvedValueOnce(Response.json({ success: true }))
    await expect(apiRequest('/auth/login', { auth: false })).rejects.toThrow('서버 응답 형식')
  })
})
