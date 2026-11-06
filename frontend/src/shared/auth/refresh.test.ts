import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { session } from './session'
import { refreshSession } from './refresh'
import { apiRequest } from '../api/client'

const response = () =>
  Response.json({ data: { accessToken: 'new', expiresIn: 1800, onboardingCompleted: true } })
beforeEach(() => session.signOut())
afterEach(() => {
  session.signOut()
  vi.unstubAllGlobals()
})

it('동시 재발급은 하나의 요청을 공유한다', async () => {
  session.signIn({ accessToken: 'old', expiresIn: 1800, onboardingCompleted: true })
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(response())
  vi.stubGlobal('fetch', fetchMock)
  expect(await Promise.all([refreshSession(), refreshSession()])).toEqual([true, true])
  expect(fetchMock).toHaveBeenCalledTimes(1)
  expect(fetchMock.mock.calls[0][1]?.credentials).toBe('include')
  expect(new Headers(fetchMock.mock.calls[0][1]?.headers).get('X-Loom-Client')).toBe('web')
  expect(session.getSnapshot().accessToken).toBe('new')
})

it('Web Locks가 있으면 탭 간 재발급 잠금을 사용한다', async () => {
  const request = vi.fn((_name: string, callback: () => Promise<boolean>) => callback())
  vi.stubGlobal('navigator', { locks: { request } })
  vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockResolvedValue(response()))
  expect(await refreshSession()).toBe(true)
  expect(request).toHaveBeenCalledWith('loom-refresh', expect.any(Function))
})

it('보호 요청 401 이후 재발급하고 원래 요청을 한 번 재시도한다', async () => {
  session.signIn({ accessToken: 'old', expiresIn: 1800, onboardingCompleted: true })
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(new Response(null, { status: 401 }))
    .mockResolvedValueOnce(response())
    .mockResolvedValueOnce(Response.json({ data: 42 }))
  vi.stubGlobal('fetch', fetchMock)
  expect(await apiRequest('/users')).toBe(42)
  expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
    '/api/users',
    '/api/auth/refresh',
    '/api/users',
  ])
  expect(new Headers(fetchMock.mock.calls[2][1]?.headers).get('Authorization')).toBe('Bearer new')
})

it('재발급 실패 시 세션을 지우고 재시도하지 않는다', async () => {
  session.signIn({ accessToken: 'old', expiresIn: 1800, onboardingCompleted: true })
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 401 }))
  vi.stubGlobal('fetch', fetchMock)
  await expect(apiRequest('/users')).rejects.toMatchObject({ status: 401 })
  expect(fetchMock).toHaveBeenCalledTimes(2)
  expect(session.getSnapshot().status).toBe('anonymous')
})

it('오래된 재발급 응답이 새 로그인 세션을 덮어쓰지 않는다', async () => {
  session.signIn({ accessToken: 'old', expiresIn: 1800, onboardingCompleted: true })
  let finish!: (response: Response) => void
  vi.stubGlobal(
    'fetch',
    vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          finish = resolve
        }),
    ),
  )
  const pending = refreshSession()
  session.signIn({ accessToken: 'another', expiresIn: 1800, onboardingCompleted: true })
  finish(response())
  expect(await pending).toBe(false)
  expect(session.getSnapshot().accessToken).toBe('another')
})
