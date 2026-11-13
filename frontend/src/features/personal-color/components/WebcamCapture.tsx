import { useEffect, useRef, useState } from 'react'
import { Button } from '../../../shared/ui/Button'

type WebcamCaptureProps = {
  onCapture: (image: Blob) => void
}

type CameraState =
  { status: 'starting' | 'ready' } | { status: 'unavailable'; message: string; retryable: boolean }

// 한 번 거부한 권한은 브라우저가 프롬프트를 다시 띄우지 않으므로(COL-TC-07),
// 재허용하는 방법과 새로고침 없는 "다시 시도" 경로를 함께 안내한다.
function cameraErrorMessage(error: unknown) {
  if (error instanceof DOMException) {
    if (error.name === 'NotAllowedError' || error.name === 'SecurityError') {
      return '카메라 권한이 꺼져 있어요. 주소창의 사이트 설정에서 카메라를 허용한 뒤 다시 시도하거나, 사진 업로드로 진행해주세요.'
    }
    if (error.name === 'NotFoundError' || error.name === 'OverconstrainedError') {
      return '사용할 수 있는 카메라를 찾지 못했어요. 카메라를 연결한 뒤 다시 시도하거나, 사진 업로드로 진행해주세요.'
    }
  }
  return '카메라를 켜지 못했어요. 다시 시도하거나 사진 업로드로 진행해주세요.'
}

export function WebcamCapture({ onCapture }: WebcamCaptureProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [camera, setCamera] = useState<CameraState>(() =>
    typeof navigator.mediaDevices?.getUserMedia === 'function'
      ? { status: 'starting' }
      : {
          status: 'unavailable',
          message: '이 브라우저에서는 웹캠을 쓸 수 없어요. 사진 업로드로 진행해주세요.',
          retryable: false,
        },
  )
  const [captureNotice, setCaptureNotice] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const media = navigator.mediaDevices
    if (typeof media?.getUserMedia !== 'function') return

    let cancelled = false
    let stream: MediaStream | null = null
    media
      .getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      })
      .then((value) => {
        if (cancelled) {
          value.getTracks().forEach((track) => track.stop())
          return
        }
        stream = value
        if (videoRef.current) videoRef.current.srcObject = value
        setCamera({ status: 'ready' })
      })
      .catch((error: unknown) => {
        if (!cancelled)
          setCamera({ status: 'unavailable', message: cameraErrorMessage(error), retryable: true })
      })

    return () => {
      cancelled = true
      stream?.getTracks().forEach((track) => track.stop())
    }
  }, [attempt])

  function handleRetry() {
    setCamera({ status: 'starting' })
    setAttempt((count) => count + 1)
  }

  function handleCapture() {
    const video = videoRef.current
    if (!video || !video.videoWidth || !video.videoHeight) {
      setCaptureNotice('카메라 화면이 아직 준비되지 않았어요. 잠시 후 다시 눌러주세요.')
      return
    }
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const context = canvas.getContext('2d')
    if (!context) {
      setCaptureNotice('사진을 만들지 못했어요. 사진 업로드로 진행해주세요.')
      return
    }
    context.drawImage(video, 0, 0, canvas.width, canvas.height)
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setCaptureNotice('사진을 만들지 못했어요. 사진 업로드로 진행해주세요.')
          return
        }
        onCapture(blob)
      },
      'image/jpeg',
      0.92,
    )
  }

  if (camera.status === 'unavailable') {
    return (
      <div className="grid gap-4 border border-line bg-sunken p-6" role="status">
        <p className="break-keep text-body-default text-fg">{camera.message}</p>
        {camera.retryable && (
          <div>
            <Button variant="secondary" size="md" onClick={handleRetry}>
              다시 시도
            </Button>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="grid gap-4">
      <div className="relative aspect-video w-full overflow-hidden border border-line-strong bg-sunken">
        {/* 거울처럼 보여야 자세를 잡기 쉬워 미리보기만 좌우 반전한다. 전송 사진은 원본 방향. */}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          aria-label="웹캠 미리보기"
          className="size-full -scale-x-100 object-cover"
        />
        {camera.status === 'starting' && (
          <p
            role="status"
            className="absolute inset-0 flex items-center justify-center text-body-default text-fg-muted"
          >
            카메라를 켜고 있어요…
          </p>
        )}
      </div>
      {captureNotice && (
        <p role="status" className="text-body-small text-danger">
          {captureNotice}
        </p>
      )}
      <div className="flex justify-center">
        <button
          type="button"
          aria-label="사진 촬영"
          disabled={camera.status !== 'ready'}
          onClick={handleCapture}
          className="size-16 cursor-pointer rounded-full border-4 border-line-strong bg-surface p-0 transition-colors duration-(--dur-fast) ease-out enabled:hover:bg-sunken disabled:cursor-not-allowed disabled:opacity-30"
        />
      </div>
    </div>
  )
}
