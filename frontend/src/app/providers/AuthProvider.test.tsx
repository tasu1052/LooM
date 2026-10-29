import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router'
import { AuthProvider } from './AuthProvider'
import { AppRouter } from '../router'
import { session } from '../../shared/auth/session'

vi.hoisted(() => {
  sessionStorage.setItem(
    'loom.access-session',
    JSON.stringify({ accessToken: 'restore-token', expiresAt: Date.now() + 1800_000 }),
  )
})
afterEach(() => {
  cleanup()
  session.signOut()
  vi.unstubAllGlobals()
})

it('새로고침 후 서버 확인 전 보호 화면을 숨기고 통신 실패는 재시도한다', async () => {
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockRejectedValueOnce(new TypeError('network failed'))
    .mockResolvedValueOnce(Response.json({ data: { onboardingCompleted: false } }))
  vi.stubGlobal('fetch', fetchMock)
  render(
    <MemoryRouter initialEntries={['/']}>
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </MemoryRouter>,
  )
  expect(screen.queryByRole('heading', { name: '나만의 스타일을 만나보세요' })).toBeNull()
  expect(await screen.findByRole('alert')).toBeDefined()
  expect(session.getSnapshot()).toMatchObject({ status: 'error', accessToken: 'restore-token' })
  fireEvent.click(screen.getByRole('button', { name: '다시 시도' }))
  expect(await screen.findByRole('heading', { name: '기본 정보를 알려주세요' })).toBeDefined()
  expect(fetchMock).toHaveBeenCalledTimes(2)
  expect(fetchMock.mock.calls[0][0]).toBe('/api/users')
})
