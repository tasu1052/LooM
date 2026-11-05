import { act, cleanup, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { AuthProvider } from './AuthProvider'
import { session } from '../../shared/auth/session'

afterEach(() => {
  cleanup()
  session.signOut()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('만료 60초 전에 재발급한다', async () => {
  vi.useFakeTimers()
  session.signIn({ accessToken: 'old', expiresIn: 1800, onboardingCompleted: true })
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockResolvedValue(
      Response.json({ data: { accessToken: 'new', expiresIn: 1800, onboardingCompleted: true } }),
    )
  vi.stubGlobal('fetch', fetchMock)
  render(
    <AuthProvider>
      <div>content</div>
    </AuthProvider>,
  )
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1_739_999)
  })
  expect(fetchMock).not.toHaveBeenCalled()
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1)
  })
  expect(fetchMock).toHaveBeenCalledTimes(1)
  expect(session.getSnapshot().accessToken).toBe('new')
})
