import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useEmailVerification } from './useEmailVerification'

const fetchMock = vi.fn<typeof fetch>()

function response(data: unknown, status = 200) {
  return Response.json({ data }, { status })
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-10-29T00:00:00Z'))
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('이메일 인증 유효 시간', () => {
  it.each(['SIGNUP', 'PASSWORD_RESET'] as const)(
    '%s 인증 토큰은 인증번호가 만료된 후에도 응답의 유효 시간까지 사용할 수 있다',
    async (purpose) => {
      fetchMock
        .mockResolvedValueOnce(response({ expiresIn: 300 }, 202))
        .mockResolvedValueOnce(response({ verificationToken: 'verified-token', expiresIn: 600 }))
      const { result, unmount } = renderHook(() => useEmailVerification(purpose))
      act(() => result.current.changeEmail('user@example.com'))
      await act(async () => result.current.requestCode())
      act(() => vi.advanceTimersByTime(240_000))
      act(() => result.current.changeCode('123456'))
      await act(async () => result.current.verifyCode())

      act(() => vi.advanceTimersByTime(60_000))
      expect(result.current.secondsUntilExpiry).toBe(0)
      expect(result.current.isVerified).toBe(true)
      expect(result.current.isVerificationCurrent()).toBe(true)

      act(() => vi.advanceTimersByTime(539_000))
      expect(result.current.isVerified).toBe(true)
      act(() => vi.advanceTimersByTime(1_000))
      expect(result.current.isVerified).toBe(false)
      expect(result.current.isVerificationCurrent()).toBe(false)
      unmount()
    },
  )

  it('서버가 코드 만료 직전에 접수한 확인 요청을 성공 처리하면 토큰을 사용한다', async () => {
    let resolveConfirmation!: (value: Response) => void
    fetchMock.mockResolvedValueOnce(response({ expiresIn: 300 }, 202)).mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          resolveConfirmation = resolve
        }),
    )
    const { result, unmount } = renderHook(() => useEmailVerification('SIGNUP'))
    act(() => result.current.changeEmail('user@example.com'))
    await act(async () => result.current.requestCode())
    act(() => vi.advanceTimersByTime(299_000))
    act(() => result.current.changeCode('123456'))
    act(() => {
      void result.current.verifyCode()
    })
    act(() => vi.advanceTimersByTime(2_000))
    await act(async () => {
      resolveConfirmation(response({ verificationToken: 'verified-token', expiresIn: 600 }))
    })
    expect(result.current.isVerified).toBe(true)
    unmount()
  })

  it('토큰 만료 시간이 누락된 응답은 인증 성공으로 처리하지 않는다', async () => {
    fetchMock
      .mockResolvedValueOnce(response({ expiresIn: 300 }, 202))
      .mockResolvedValueOnce(response({ verificationToken: 'verified-token' }))
    const { result, unmount } = renderHook(() => useEmailVerification('SIGNUP'))
    act(() => result.current.changeEmail('user@example.com'))
    await act(async () => result.current.requestCode())
    act(() => result.current.changeCode('123456'))
    await act(async () => result.current.verifyCode())
    expect(result.current.isVerified).toBe(false)
    expect(result.current.verificationToken).toBeNull()
    expect(result.current.error).toBeTruthy()
    unmount()
  })

  it('인증번호 재요청이 성공하면 이전 토큰을 폐기한다', async () => {
    fetchMock
      .mockResolvedValueOnce(response({ expiresIn: 300 }, 202))
      .mockResolvedValueOnce(response({ verificationToken: 'verified-token', expiresIn: 600 }))
      .mockResolvedValueOnce(response({ expiresIn: 300 }, 202))
    const { result, unmount } = renderHook(() => useEmailVerification('SIGNUP'))
    act(() => result.current.changeEmail('user@example.com'))
    await act(async () => result.current.requestCode())
    act(() => result.current.changeCode('123456'))
    await act(async () => result.current.verifyCode())
    act(() => vi.advanceTimersByTime(60_000))
    await act(async () => result.current.requestCode())
    expect(result.current.verificationToken).toBeNull()
    expect(result.current.isVerificationCurrent()).toBe(false)
    expect(result.current.secondsUntilExpiry).toBe(300)
    unmount()
  })
})
