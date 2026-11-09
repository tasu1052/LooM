import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getCachedDisplayName } from '../../shared/auth/displayName'
import { session } from '../../shared/auth/session'
import {
  changePassword,
  CurrentPasswordMismatchError,
  SessionCheckError,
  updateProfile,
} from './api'

const fetchMock = vi.fn<typeof fetch>()
const unauthorized = () =>
  Response.json({ error: { code: 'UNAUTHORIZED', message: 'Unauthorized' } }, { status: 401 })

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  session.signIn({ accessToken: 'test-token', expiresIn: 1800, onboardingCompleted: true })
})
afterEach(() => {
  session.signOut()
  vi.unstubAllGlobals()
})

describe('비밀번호 변경 시 401 처리', () => {
  it('세션이 유효하면 비밀번호 불일치를 안내하고 로그인 상태를 유지한다', async () => {
    fetchMock
      .mockResolvedValueOnce(unauthorized())
      .mockResolvedValueOnce(Response.json({ data: { onboardingCompleted: true } }))
    await expect(changePassword('wrong', 'newpass123')).rejects.toBeInstanceOf(
      CurrentPasswordMismatchError,
    )
    expect(session.getSnapshot().status).toBe('authenticated')
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(['/api/users/password', '/api/users'])
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
      currentPassword: 'wrong',
      newPassword: 'newpass123',
    })
  })

  it('세션 확인도 401이면 세션을 폐기한다', async () => {
    fetchMock.mockResolvedValueOnce(unauthorized()).mockResolvedValueOnce(unauthorized())
    await expect(changePassword('wrong', 'newpass123')).rejects.toMatchObject({ status: 401 })
    expect(session.getSnapshot().status).toBe('anonymous')
  })

  it('세션 확인 중 네트워크 오류는 비밀번호 불일치로 단정하지 않는다', async () => {
    fetchMock.mockResolvedValueOnce(unauthorized()).mockRejectedValueOnce(new Error('network'))
    await expect(changePassword('wrong', 'newpass123')).rejects.toBeInstanceOf(SessionCheckError)
    expect(session.getSnapshot().status).toBe('authenticated')
  })

  it('세션 확인 응답 형식이 잘못되면 비밀번호 불일치로 단정하지 않는다', async () => {
    fetchMock
      .mockResolvedValueOnce(unauthorized())
      .mockResolvedValueOnce(Response.json({ data: {} }))
    await expect(changePassword('wrong', 'newpass123')).rejects.toBeInstanceOf(SessionCheckError)
    expect(session.getSnapshot().status).toBe('authenticated')
  })
})

describe('닉네임 변경', () => {
  it('바꾼 닉네임을 기억해 홈이 옛 이름을 잠깐 보여주지 않게 한다', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }))
    await updateProfile({ username: '  새이름 ' })
    expect(getCachedDisplayName()).toBe('새이름')
  })
})
