import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { session } from '../../../shared/auth/session'
import { DIAGNOSIS_POLL_INTERVAL_MS, useColorDiagnosis } from './useColorDiagnosis'

const fetchMock = vi.fn<typeof fetch>()

const accepted = () => Response.json({ data: { diagnosisId: 7 } }, { status: 202 })
const statusResponse = (data: Record<string, unknown>) =>
  Response.json({
    data: { diagnosisId: 7, personalColor: null, confidence: null, failureReason: null, ...data },
  })

beforeEach(() => {
  vi.useFakeTimers()
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  session.signIn({ accessToken: 'test-token', expiresIn: 1800, onboardingCompleted: false })
})

afterEach(() => {
  session.signOut()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('퍼스널 컬러 진단 폴링', () => {
  it('접수 후 2초 간격으로 폴링하다 COMPLETED 에서 결과를 내놓는다', async () => {
    const { result } = renderHook(() => useColorDiagnosis())
    expect(result.current.phase.step).toBe('idle')

    fetchMock.mockResolvedValueOnce(accepted())
    await act(async () => {
      await result.current.submit(new Blob(['x'], { type: 'image/jpeg' }))
    })
    expect(result.current.phase.step).toBe('analyzing')
    expect(fetchMock).toHaveBeenCalledTimes(1)

    fetchMock.mockResolvedValueOnce(statusResponse({ status: 'PROCESSING' }))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(DIAGNOSIS_POLL_INTERVAL_MS)
    })
    expect(result.current.phase.step).toBe('analyzing')
    expect(fetchMock).toHaveBeenCalledTimes(2)

    fetchMock.mockResolvedValueOnce(
      statusResponse({ status: 'COMPLETED', personalColor: 'AUTUMN_DEEP', confidence: 0.77 }),
    )
    await act(async () => {
      await vi.advanceTimersByTimeAsync(DIAGNOSIS_POLL_INTERVAL_MS)
    })
    expect(result.current.phase).toEqual({
      step: 'completed',
      personalColor: 'AUTUMN_DEEP',
      confidence: 0.77,
    })
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it('FAILED 는 실패 사유와 함께 재촬영 단계로 보낸다', async () => {
    const { result } = renderHook(() => useColorDiagnosis())

    fetchMock.mockResolvedValueOnce(accepted())
    await act(async () => {
      await result.current.submit(new Blob(['x']))
    })

    fetchMock.mockResolvedValueOnce(
      statusResponse({ status: 'FAILED', failureReason: '얼굴이 두 명 이상 감지됐어요.' }),
    )
    await act(async () => {
      await vi.advanceTimersByTimeAsync(DIAGNOSIS_POLL_INTERVAL_MS)
    })
    expect(result.current.phase).toEqual({
      step: 'failed',
      reason: '얼굴이 두 명 이상 감지됐어요.',
    })
  })

  it('접수 실패는 오류 메시지로 끝나고 폴링하지 않는다', async () => {
    const { result } = renderHook(() => useColorDiagnosis())

    fetchMock.mockResolvedValueOnce(
      Response.json(
        { error: { code: 'AI_SERVICE_UNAVAILABLE', message: 'AI 서버가 응답하지 않아요.' } },
        { status: 503 },
      ),
    )
    await act(async () => {
      await result.current.submit(new Blob(['x']))
    })
    expect(result.current.phase).toEqual({ step: 'error', message: 'AI 서버가 응답하지 않아요.' })

    await act(async () => {
      await vi.advanceTimersByTimeAsync(DIAGNOSIS_POLL_INTERVAL_MS * 3)
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('폴링 중 일시 오류는 2회까지 조용히 재시도한다', async () => {
    const { result } = renderHook(() => useColorDiagnosis())

    fetchMock.mockResolvedValueOnce(accepted())
    await act(async () => {
      await result.current.submit(new Blob(['x']))
    })

    fetchMock.mockRejectedValueOnce(new Error('network'))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(DIAGNOSIS_POLL_INTERVAL_MS)
    })
    expect(result.current.phase.step).toBe('analyzing')

    fetchMock.mockResolvedValueOnce(
      statusResponse({ status: 'COMPLETED', personalColor: 'SPRING_LIGHT', confidence: 0.9 }),
    )
    await act(async () => {
      await vi.advanceTimersByTimeAsync(DIAGNOSIS_POLL_INTERVAL_MS)
    })
    expect(result.current.phase.step).toBe('completed')
  })

  it('폴링 오류가 연속 3회면 오류로 끝난다', async () => {
    const { result } = renderHook(() => useColorDiagnosis())

    fetchMock.mockResolvedValueOnce(accepted())
    await act(async () => {
      await result.current.submit(new Blob(['x']))
    })

    fetchMock.mockRejectedValue(new Error('network'))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(DIAGNOSIS_POLL_INTERVAL_MS * 3)
    })
    expect(result.current.phase.step).toBe('error')
    // 접수 1회 + 폴링 3회(원시도 1 + 재시도 2)
    expect(fetchMock).toHaveBeenCalledTimes(4)
  })

  it('reset 하면 진행 중인 폴링을 멈춘다', async () => {
    const { result } = renderHook(() => useColorDiagnosis())

    fetchMock.mockResolvedValueOnce(accepted())
    await act(async () => {
      await result.current.submit(new Blob(['x']))
    })
    expect(result.current.phase.step).toBe('analyzing')

    act(() => {
      result.current.reset()
    })
    expect(result.current.phase.step).toBe('idle')

    await act(async () => {
      await vi.advanceTimersByTimeAsync(DIAGNOSIS_POLL_INTERVAL_MS * 3)
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
