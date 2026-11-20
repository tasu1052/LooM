import { useEffect, useRef } from 'react'
import { Button } from '../../../shared/ui/Button'
import type { TryOnState } from '../useTryOn'

type Props = {
  state: TryOnState
  canStart: boolean
  /** 웹캠만 켠다 (착장 서버 연결 없음) */
  onOpenCamera: () => void
  /** 착장 서버 연결 + 코디 입히기 */
  onStart: () => void
  onStop: () => void
}

const STATUS_TEXT: Partial<Record<TryOnState['phase'], string>> = {
  camera: '카메라를 켜고 있어요…',
  connecting: '착장 서버에 연결하고 있어요…',
  waiting: '착장 영상을 준비하고 있어요…',
  preview: '전신이 보이게 자리를 잡고 [착장 시작]을 눌러 주세요',
}

/** 왼쪽 무대: 원격 착장 영상(없으면 내 웹캠 미리보기) + 상태 · 남은 시간 · 시작/종료 */
export function TryOnStage({ state, canStart, onOpenCamera, onStart, onStop }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const { phase, remoteTrack, localStream } = state

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    video.srcObject = remoteTrack ? new MediaStream([remoteTrack]) : localStream
    return () => {
      video.srcObject = null
    }
  }, [remoteTrack, localStream])

  const running =
    phase === 'camera' || phase === 'connecting' || phase === 'waiting' || phase === 'live'
  const finished = phase === 'ended' || phase === 'error'
  const blocked = phase === 'insecure' || phase === 'unsupported' || phase === 'camera-denied'
  const preview = phase === 'preview'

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
        {STATUS_TEXT[phase] && (
          <p
            role="status"
            className="absolute inset-x-0 bottom-0 bg-surface/80 px-4 py-2 text-body-small text-fg"
          >
            {STATUS_TEXT[phase]}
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
      {/* 처음엔 [카메라 켜기] 로 위치만 잡고, [착장 시작] 부터 착장 서버에 연결한다 (S15P31A104-190) */}
      <div className="flex flex-wrap gap-3">
        {!running && !preview && !finished && (
          <Button size="lg" onClick={onOpenCamera} disabled={state.dailyLimited}>
            카메라 켜기
          </Button>
        )}
        {(preview || finished) && (
          <Button size="lg" onClick={onStart} disabled={!canStart || state.dailyLimited}>
            {finished ? '다시 시작' : '착장 시작'}
          </Button>
        )}
        {(running || preview) && (
          <Button size="lg" variant="secondary" onClick={onStop}>
            끝내기
          </Button>
        )}
      </div>
      <p className="text-body-small text-fg-muted">
        한 번에 최대 120초 동안 실시간 착장을 확인할 수 있어요.
      </p>
    </div>
  )
}
