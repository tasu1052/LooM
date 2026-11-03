import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { session } from '../../shared/auth/session'
import { getDiagnosis, requestDiagnosis } from './api'

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  session.signIn({ accessToken: 'test-token', expiresIn: 1800, onboardingCompleted: false })
})

afterEach(() => {
  session.signOut()
  vi.unstubAllGlobals()
})

describe('COLOR-01 진단 접수', () => {
  it('사진을 multipart 로 보내고 diagnosisId 를 반환한다', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ data: { diagnosisId: 7 } }, { status: 202 }))

    const image = new File(['fake'], 'face.png', { type: 'image/png' })
    await expect(requestDiagnosis(image)).resolves.toBe(7)

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/personal-color/diagnoses')
    expect(init.method).toBe('POST')
    expect(init.body).toBeInstanceOf(FormData)
    expect((init.body as FormData).get('image')).toBeInstanceOf(File)
    expect(new Headers(init.headers).get('Content-Type')).toBeNull()
  })

  it('diagnosisId 가 없으면 계약 오류로 처리한다', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ data: {} }, { status: 202 }))
    await expect(requestDiagnosis(new Blob(['x']))).rejects.toThrow('진단 접수 응답')
  })
})

describe('COLOR-02 진단 상태 조회', () => {
  it('COMPLETED 는 12톤과 confidence 를 검증해 반환한다', async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({
        data: {
          diagnosisId: 7,
          status: 'COMPLETED',
          personalColor: 'SUMMER_COOL',
          confidence: 0.8215,
          failureReason: null,
        },
      }),
    )

    const result = await getDiagnosis(7)
    expect(result.personalColor).toBe('SUMMER_COOL')
    expect(result.confidence).toBe(0.8215)
    expect(fetchMock.mock.calls[0][0]).toBe('/api/personal-color/diagnoses/7')
  })

  it('COMPLETED 인데 톤이 12톤 밖이면 계약 오류로 처리한다', async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({
        data: {
          diagnosisId: 7,
          status: 'COMPLETED',
          personalColor: 'MUTE_SUMMER',
          confidence: 0.9,
        },
      }),
    )
    await expect(getDiagnosis(7)).rejects.toThrow('진단 결과 응답')
  })

  it('FAILED 는 실패 사유를 그대로 전달한다', async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({
        data: {
          diagnosisId: 7,
          status: 'FAILED',
          personalColor: null,
          confidence: null,
          failureReason: '얼굴을 찾지 못했어요.',
        },
      }),
    )

    const result = await getDiagnosis(7)
    expect(result.status).toBe('FAILED')
    expect(result.failureReason).toBe('얼굴을 찾지 못했어요.')
  })

  it('알 수 없는 상태는 계약 오류로 처리한다', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ data: { diagnosisId: 7, status: 'DONE' } }))
    await expect(getDiagnosis(7)).rejects.toThrow('진단 상태 응답')
  })
})
