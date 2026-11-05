import { cleanup, render, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { AuthProvider } from './AuthProvider'
import { session } from '../../shared/auth/session'

vi.hoisted(() => sessionStorage.clear())
afterEach(() => {
  cleanup()
  session.signOut()
  vi.unstubAllGlobals()
})

it('저장된 access가 없으면 시작 시 refresh로 복원한다', async () => {
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockResolvedValue(
      Response.json({
        data: { accessToken: 'restored', expiresIn: 1800, onboardingCompleted: true },
      }),
    )
  vi.stubGlobal('fetch', fetchMock)
  render(
    <AuthProvider>
      <div>content</div>
    </AuthProvider>,
  )
  await waitFor(() => expect(session.getSnapshot().accessToken).toBe('restored'))
  expect(fetchMock).toHaveBeenCalledTimes(1)
  expect(fetchMock.mock.calls[0][0]).toBe('/api/auth/refresh')
})
