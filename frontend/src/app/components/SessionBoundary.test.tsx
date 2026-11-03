import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router'
import { AuthProvider } from '../providers/AuthProvider'
import { AppRouter } from '../router'
import { session } from '../../shared/auth/session'

// 새로고침으로 저장된 세션을 복원하는 상황. session 은 import 시점에 sessionStorage 를 읽는다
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

it('/ 에서 세션 확인에 실패한 뒤 로그인으로 돌아가기를 누르면 랜딩이 아니라 로그인 화면이 뜬다', async () => {
  vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockRejectedValue(new TypeError('network failed')))
  render(
    <MemoryRouter initialEntries={['/']}>
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </MemoryRouter>,
  )
  expect(await screen.findByRole('heading', { name: '연결이 잠시 끊겼어요' })).toBeDefined()

  fireEvent.click(screen.getByRole('button', { name: '로그인으로 돌아가기' }))

  expect(await screen.findByRole('heading', { name: '로그인' })).toBeDefined()
  expect(screen.queryByRole('heading', { level: 1, name: /Your taste/ })).toBeNull()
  expect(session.getSnapshot().status).toBe('anonymous')
})
