import { useEffect, useRef } from 'react'
import { Button } from '../../../shared/ui/Button'
import { cn } from '../../../shared/utils/cn'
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
  live: 'Live',
  ended: 'Ended',
  error: 'Error',
}

/**
 * 09 실시간 착장 왼쪽 (S15P31A104-189): 16:10 카메라(원격 착장 영상, 없으면 내 웹캠 미리보기). 카메라가 꺼져 있으면 화면 안에 주의사항.
 * 카메라 켜기/끄기와 착장 시작/종료는 안내 아래 버튼으로 따로 누른다. 카메라를 끄면 착장도 끝난다 (S15P31A104-187)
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
  const status =
    camera === 'starting'
      ? '카메라를 켜고 있어요…'
      : (STATUS_TEXT[phase] ?? (camera === 'on' ? 'Camera ready' : 'Camera off'))
  // 상태 점: 카메라가 켜져 있을 때만 빨강(녹화 표시처럼), 꺼져 있으면 회색
  const dot = camera === 'on' ? 'bg-danger' : 'bg-fg-muted'

  return (
    <div className="flex w-full min-w-0 flex-col">
      <div className="relative aspect-16/10 w-full overflow-hidden bg-camera">
        {/* 미리보기도 착장 영상(Decart, 원본 방향)과 같은 방향 — 옷을 입힐 때 화면이 뒤집히지 않게 */}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          aria-label={remoteTrack ? '착장 영상' : '웹캠 미리보기'}
          className={cn('size-full object-cover', camera === 'off' && !remoteTrack && 'invisible')}
        />

        {/* 좌상단: 상태 점 + 상태 */}
        <p
          role="status"
          className="absolute top-6 left-6 m-0 flex items-center gap-2 font-mono text-[11px] tracking-[0.14em] text-[#BDBDBD] uppercase"
        >
          <span aria-hidden className={cn('size-2 shrink-0 rounded-full', dot)} />
          {status}
          {state.queue && ` 대기 ${state.queue.position}/${state.queue.size}`}
        </p>

        {/* 카메라가 꺼져 있으면 가운데에 안내 + 주의사항 */}
        {camera !== 'on' && !remoteTrack && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center break-keep">
            <p className="m-0 text-base text-[#BDBDBD]">착장 전 확인해 주세요</p>
            <p className="m-0 text-sm leading-[1.6] text-[#8A8A8A]">
              전신이 화면에 들어오도록 카메라에서 떨어져 서 주세요
            </p>
          </div>
        )}
      </div>

      {(blocked || finished) && state.message && (
        <div
          role={phase === 'ended' ? 'status' : 'alert'}
          className={cn(
            'mt-3 text-body-small',
            phase === 'ended' ? 'text-fg-muted' : 'text-danger',
          )}
        >
          {state.message}
        </div>
      )}
      {state.imageNotice && (
        <div role="alert" className="mt-3 text-body-small text-danger">
          {state.imageNotice}
        </div>
      )}

      {/* 카메라 켜기/끄기 · 착장 시작/종료 (S15P31A104-187) */}
      <div className="mt-4 flex flex-wrap gap-3">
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
    </div>
  )
}
