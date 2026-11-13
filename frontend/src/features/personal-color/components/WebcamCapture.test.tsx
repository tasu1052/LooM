import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { WebcamCapture } from './WebcamCapture'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function stubGetUserMedia(getUserMedia: (typeof navigator.mediaDevices)['getUserMedia']) {
  vi.stubGlobal('navigator', {
    ...navigator,
    mediaDevices: { getUserMedia } as unknown as MediaDevices,
  })
}

describe('웹캠 캡처', () => {
  // 한 번 거부한 권한은 브라우저가 프롬프트를 다시 띄우지 않는다 (COL-TC-07)
  it('권한 거부 시 재허용 방법을 안내하고 다시 시도로 새로고침 없이 복구한다', async () => {
    const getUserMedia = vi
      .fn()
      .mockRejectedValueOnce(new DOMException('denied', 'NotAllowedError'))
      .mockResolvedValueOnce({ getTracks: () => [] } as unknown as MediaStream)
    stubGetUserMedia(getUserMedia)

    render(<WebcamCapture onCapture={vi.fn()} />)

    expect(await screen.findByText(/사이트 설정에서 카메라를 허용한 뒤 다시 시도/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }))
    expect(await screen.findByLabelText('웹캠 미리보기')).toBeTruthy()
    expect(getUserMedia).toHaveBeenCalledTimes(2)
  })

  it('웹캠 API 가 없는 브라우저에서는 다시 시도 없이 업로드 안내만 보여준다', () => {
    vi.stubGlobal('navigator', { ...navigator, mediaDevices: undefined })

    render(<WebcamCapture onCapture={vi.fn()} />)

    expect(screen.getByText(/이 브라우저에서는 웹캠을 쓸 수 없어요/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: '다시 시도' })).toBeNull()
  })
})
