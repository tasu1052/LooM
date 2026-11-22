import { useEffect, useRef } from 'react'
import { Button } from '../../../shared/ui/Button'
import type { TryOnState } from '../useTryOn'

type Props = {
  state: TryOnState
  canStart: boolean
  onCameraOn: () => void
  onCameraOff: () => void
  onStart: () => void
  onStop: () => void
}

const STATUS_TEXT: Partial<Record<TryOnState['phase'], string>> = {
  connecting: '착장 서버에 연결하고 있어요…',
  waiting: '착장 영상을 준비하고 있어요…',
}

/**
 * 왼쪽 무대: 원격 착장 영상(없으면 내 웹캠 미리보기) + 상태.
 * 카메라 켜기/끄기와 착장 시작/종료는 따로 누른다. 카메라를 끄면 착장도 끝난다.
 */
export function TryOnStage({ state, canStart, onCameraOn, onCameraOff, onStart, onStop }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const { phase, camera, remoteTrack, localStream } = state

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    video.srcObject = remoteTrack ? new MediaStream([remoteTrack]) : localStream
    return () => {
      video.srcObject = null
    }
  }, [remoteTrack, localStream])

  const running = phase === 'connecting' || phase === 'waiting' || phase === 'live'
  const finished = phase === 'ended' || phase === 'error'
  const blocked = phase === 'insecure' || phase === 'unsupported' || phase === 'camera-denied'
  const status = camera === 'starting' ? '카메라를 켜고 있어요…' : STATUS_TEXT[phase]

  return (
    <div className="flex flex-col gap-4">
      {/* 화면 높이가 낮으면 버튼이 밀려나지 않게 높이 기준으로 너비를 제한 */}
      <div className="relative mx-auto aspect-video w-full max-w-[calc((100dvh-16rem)*16/9)] overflow-hidden border border-line-strong bg-sunken">
        {/* 원격 영상은 원본 방향, 내 미리보기만 거울처럼 */}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          aria-label={remoteTrack ? '착장 영상' : '웹캠 미리보기'}
          className={remoteTrack ? 'size-full object-cover' : 'size-full -scale-x-100 object-cover'}
        />
        {camera === 'off' && (
          <p className="absolute inset-0 m-0 flex items-center justify-center px-4 text-center text-body-small text-fg-muted">
            카메라를 켜면 내 모습이 보여요.
          </p>
        )}
        {status && (
          <p
            role="status"
            className="absolute inset-x-0 bottom-0 bg-surface/80 px-4 py-2 text-body-small text-fg"
          >
            {status}
            {state.queue && ` 대기 ${state.queue.position}/${state.queue.size}`}
          </p>
        )}
        {phase === 'live' && (
          <p className="absolute top-3 left-3 font-mono text-label-mono-small text-fg bg-surface/80 px-2 py-1">
            LIVE {state.seconds}s
          </p>
        )}
      </div>
      {(blocked || finished) && state.message && (
        <p
          role={phase === 'ended' ? 'status' : 'alert'}
          className={
            phase === 'ended' ? 'text-body-small text-fg-muted' : 'text-body-small text-danger'
          }
        >
          {state.message}
        </p>
      )}
      {state.imageNotice && (
        <p role="alert" className="text-body-small text-danger">
          {state.imageNotice}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        {camera === 'on' ? (
          <Button size="lg" variant="secondary" onClick={onCameraOff}>
            카메라 끄기
          </Button>
        ) : (
          <Button
            size="lg"
            variant="secondary"
            onClick={onCameraOn}
            disabled={camera === 'starting'}
          >
            카메라 켜기
          </Button>
        )}
        {running ? (
          <Button size="lg" variant="secondary" onClick={onStop}>
            착장 종료
          </Button>
        ) : (
          <Button
            size="lg"
            onClick={onStart}
            disabled={camera !== 'on' || !canStart || state.dailyLimited}
          >
            {finished ? '다시 시작' : '착장 시작'}
          </Button>
        )}
      </div>
      <p className="text-body-small text-fg-muted">
        카메라를 먼저 켜서 위치를 맞춘 뒤 착장을 시작하세요. 한 번에 최대 120초 동안 실시간 착장을
        확인할 수 있어요.
      </p>
    </div>
  )
}
