import { afterEach, expect, it, vi } from 'vitest'
import { session } from '../../shared/auth/session'
import { logout } from './logout'

afterEach(() => {
  session.signOut()
  vi.unstubAllGlobals()
})

it.each([true, false])('서버 로그아웃 성공 여부와 관계없이 세션을 비운다: %s', async (success) => {
  session.signIn({ accessToken: 'token', expiresIn: 1800, onboardingCompleted: true })
  const fetchMock = vi.fn<typeof fetch>()
  if (success) fetchMock.mockResolvedValue(new Response(null, { status: 204 }))
  else fetchMock.mockRejectedValue(new Error('network'))
  vi.stubGlobal('fetch', fetchMock)
  await logout()
  const [url, options] = fetchMock.mock.calls[0]
  expect(url).toBe('/api/auth/logout')
  expect(options?.credentials).toBe('include')
  expect(new Headers(options?.headers).get('X-Loom-Client')).toBe('web')
  expect(session.getSnapshot().status).toBe('anonymous')
})
