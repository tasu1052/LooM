import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { session } from '../../../shared/auth/session'
import { DIAGNOSIS_POLL_INTERVAL_MS } from '../hooks/useColorDiagnosis'
import { PersonalColorDiagnosis } from './PersonalColorDiagnosis'

const fetchMock = vi.fn<typeof fetch>()

const accepted = () => Response.json({ data: { diagnosisId: 7 } }, { status: 202 })
const statusResponse = (data: Record<string, unknown>) =>
  Response.json({
    data: { diagnosisId: 7, personalColor: null, confidence: null, failureReason: null, ...data },
  })

function renderDiagnosis(overrides: Partial<Parameters<typeof PersonalColorDiagnosis>[0]> = {}) {
  return render(<PersonalColorDiagnosis onBack={vi.fn()} onConfirm={vi.fn()} {...overrides} />)
}

function uploadPhoto() {
  const file = new File(['fake'], 'face.png', { type: 'image/png' })
  fireEvent.change(screen.getByLabelText('진단용 사진 업로드'), { target: { files: [file] } })
}

// jsdom 은 <dialog> 의 showModal · close 를 구현하지 않는다
beforeAll(() => {
  const proto = HTMLDialogElement.prototype
  if (!proto.showModal) {
    proto.showModal = function (this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    proto.close = function (this: HTMLDialogElement) {
      this.removeAttribute('open')
    }
  }
})

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  session.signIn({ accessToken: 'test-token', expiresIn: 1800, onboardingCompleted: false })
})

afterEach(() => {
  cleanup()
  session.signOut()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('퍼스널 컬러 진단 화면', () => {
  it('촬영 가이드에서 시작하고 사진 업로드로 대체할 수 있다', async () => {
    renderDiagnosis()

    expect(screen.getByRole('heading', { name: '퍼스널 컬러를 진단해요' })).toBeTruthy()
    expect(screen.getByText('정면 응시')).toBeTruthy()
    expect(screen.getByText('자연광')).toBeTruthy()

    uploadPhoto()
    expect(screen.getByRole('heading', { name: '이 사진으로 진단할까요?' })).toBeTruthy()
    // FileReader 가 data URL 을 읽은 뒤에 미리보기 이미지가 나타난다.
    const preview = (await screen.findByAltText('진단에 사용할 사진 미리보기')) as HTMLImageElement
    expect(preview.src.startsWith('data:image/png')).toBe(true)

    // 업로드한 사진의 미리보기에는 재촬영 대신 업로드 중심의 버튼을 보여준다.
    expect(screen.getByRole('button', { name: '다른 사진 업로드' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '웹캠으로 촬영하기' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: '다시 촬영하기' })).toBeNull()
    const replacement = new File(['other'], 'other.jpg', { type: 'image/jpeg' })
    fireEvent.change(screen.getByLabelText('진단용 사진 업로드'), {
      target: { files: [replacement] },
    })
    expect(screen.getByRole('heading', { name: '이 사진으로 진단할까요?' })).toBeTruthy()
    await screen.findByAltText('진단에 사용할 사진 미리보기')
  })

  // COLOR-01 계약: JPEG · PNG, 10MB 이하 (COL-TC-06)
  it('JPEG · PNG 가 아니거나 10MB 를 넘는 파일은 업로드 단계에서 구체적으로 안내한다', () => {
    renderDiagnosis()
    const input = screen.getByLabelText('진단용 사진 업로드')

    fireEvent.change(input, {
      target: { files: [new File(['fake'], 'note.txt', { type: 'text/plain' })] },
    })
    expect(screen.getByText(/JPEG · PNG 사진만 올릴 수 있어요/)).toBeTruthy()

    const oversized = new File(['fake'], 'face.png', { type: 'image/png' })
    Object.defineProperty(oversized, 'size', { value: 10 * 1024 * 1024 + 1 })
    fireEvent.change(input, { target: { files: [oversized] } })
    expect(screen.getByText(/10MB 이하 사진으로 올려주세요/)).toBeTruthy()

    // 가이드 화면에 머물고 서버로는 아무것도 보내지 않는다
    expect(screen.getByRole('heading', { name: '퍼스널 컬러를 진단해요' })).toBeTruthy()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('접수가 VALIDATION_ERROR 로 거부되면 형식 · 크기를 짚어 안내한다', async () => {
    renderDiagnosis()
    uploadPhoto()
    fetchMock.mockResolvedValueOnce(
      Response.json(
        { error: { code: 'VALIDATION_ERROR', message: '입력값 검증에 실패했습니다.' } },
        { status: 400 },
      ),
    )
    fireEvent.click(screen.getByRole('button', { name: '이 사진으로 진단하기' }))

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('JPEG · PNG, 10MB 이하 사진인지 확인해주세요')
  })

  it('진단 완료까지 폴링한 뒤 톤 · 팔레트를 보여주고 저장을 넘긴다', async () => {
    vi.useFakeTimers()
    const onConfirm = vi.fn()
    renderDiagnosis({ onConfirm, confirmLabel: '저장하고 시작하기' })

    uploadPhoto()
    fetchMock.mockResolvedValueOnce(accepted())
    fireEvent.click(screen.getByRole('button', { name: '이 사진으로 진단하기' }))
    await act(async () => {})
    expect(screen.getByRole('heading', { name: '사진을 분석하고 있어요' })).toBeTruthy()

    // 진단하는 동안 모달이 떠서 진행 상태를 알려준다
    const dialog = screen.getByRole('dialog', { name: '진단 중입니다' })
    expect(dialog.hasAttribute('open')).toBe(true)
    expect(dialog.textContent).toContain('AI가 얼굴의 톤을 분석하고 있어요')

    fetchMock.mockResolvedValueOnce(
      statusResponse({ status: 'COMPLETED', personalColor: 'SUMMER_COOL', confidence: 0.8215 }),
    )
    await act(async () => {
      await vi.advanceTimersByTimeAsync(DIAGNOSIS_POLL_INTERVAL_MS)
    })

    expect(screen.getByRole('dialog', { hidden: true }).hasAttribute('open')).toBe(false)
    expect(screen.getByRole('heading', { name: '여름 쿨' })).toBeTruthy()
    // 확신도 퍼센트는 보여주지 않는다 (S15P31A104-146)
    expect(screen.queryByText(/확신도/)).toBeNull()
    expect(screen.getByText('#8D0C08')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '저장하고 시작하기' }))
    expect(onConfirm).toHaveBeenCalledWith('SUMMER_COOL')
  })

  it('진단 실패 시 사유를 보여주고 재촬영으로 돌아간다', async () => {
    vi.useFakeTimers()
    renderDiagnosis()

    uploadPhoto()
    fetchMock.mockResolvedValueOnce(accepted())
    fireEvent.click(screen.getByRole('button', { name: '이 사진으로 진단하기' }))
    await act(async () => {})

    fetchMock.mockResolvedValueOnce(
      statusResponse({ status: 'FAILED', failureReason: '사진에서 얼굴을 찾지 못했어요.' }),
    )
    await act(async () => {
      await vi.advanceTimersByTimeAsync(DIAGNOSIS_POLL_INTERVAL_MS)
    })

    expect(screen.getByRole('alert').textContent).toContain('사진에서 얼굴을 찾지 못했어요.')

    // 재촬영 경로: jsdom 에는 웹캠이 없어 업로드 대체 안내까지 확인한다.
    fireEvent.click(screen.getByRole('button', { name: '다시 촬영하기' }))
    expect(screen.getByRole('heading', { name: '정면을 보고 촬영해주세요' })).toBeTruthy()
    expect(screen.getByRole('status').textContent).toContain('웹캠을 쓸 수 없어요')
  })

  it('저장 오류 메시지를 결과 화면에 보여준다', async () => {
    vi.useFakeTimers()
    renderDiagnosis({ confirmError: '온보딩 저장에 실패했어요. 잠시 후 다시 시도해주세요.' })

    uploadPhoto()
    fetchMock.mockResolvedValueOnce(accepted())
    fireEvent.click(screen.getByRole('button', { name: '이 사진으로 진단하기' }))
    await act(async () => {})
    fetchMock.mockResolvedValueOnce(
      statusResponse({ status: 'COMPLETED', personalColor: 'WINTER_COOL', confidence: 0.5 }),
    )
    await act(async () => {
      await vi.advanceTimersByTimeAsync(DIAGNOSIS_POLL_INTERVAL_MS)
    })

    expect(screen.getByRole('alert').textContent).toContain('온보딩 저장에 실패했어요.')
  })
})
