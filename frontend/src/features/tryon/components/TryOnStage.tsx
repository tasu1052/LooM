import { useEffect, useRef } from 'react'
import { cn } from '../../../shared/utils/cn'
import type { TryOnState } from '../useTryOn'

type Props = {
  state: TryOnState
  canStart: boolean
  onStart: () => void
  onStop: () => void
}

const STATUS_TEXT: Partial<Record<TryOnState['phase'], string>> = {
  idle: 'Camera ready',
  camera: '카메라를 켜고 있어요…',
  connecting: '착장 서버에 연결하고 있어요…',
  waiting: '착장 영상을 준비하고 있어요…',
  live: 'Live',
  ended: 'Ended',
  error: 'Error',
}

const NOTICES = [
  '전신이 화면에 들어오도록 카메라에서 떨어져 서 주세요',
  '연결이 끊기면 자동으로 다시 붙지 않아요. [다시 시작]을 눌러 주세요',
  '한 번에 최대 60초까지 확인할 수 있어요',
]

/** 남은 초 → mm:ss. 시작 전엔 "— : —" */
function formatRemaining(seconds: number | null) {
  if (seconds === null) return '— : —'
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

/**
 * 09 실시간 착장 왼쪽: 16:10 카메라(원격 착장 영상, 없으면 내 웹캠 미리보기) + 바로 아래 시작 전 안내 3칸.
 * 카메라 위에 상태 · 남은 시간 · 전신 가이드 · 시작/끝내기 버튼을 얹는다
 */
export function TryOnStage({ state, canStart, onStart, onStop }: Props) {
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
  const hasVideo = Boolean(remoteTrack || localStream)
  const status = STATUS_TEXT[phase]

  return (
    <div className="flex w-full min-w-0 flex-col">
      <div className="relative aspect-16/10 w-full overflow-hidden bg-camera">
        {/* 원격 영상은 원본 방향, 내 미리보기만 거울처럼 */}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          aria-label={remoteTrack ? '착장 영상' : '웹캠 미리보기'}
          className={cn(
            'size-full object-cover',
            !remoteTrack && '-scale-x-100',
            !hasVideo && 'invisible',
          )}
        />

        {/* 좌상단: 상태 점 + 상태 */}
        {status && (
          <p
            role="status"
            className="absolute top-6 left-6 m-0 flex items-center gap-2 font-mono text-[11px] tracking-[0.14em] text-[#BDBDBD] uppercase"
          >
            <span aria-hidden className="size-2 shrink-0 rounded-full bg-accent-on-dark" />
            {status}
            {state.queue && ` 대기 ${state.queue.position}/${state.queue.size}`}
          </p>
        )}

        {/* 우상단: 남은 시간 */}
        <p className="absolute top-6 right-6 m-0 font-mono text-[11px] tracking-[0.14em] text-[#BDBDBD]">
          <span className="sr-only">남은 시간 </span>
          {formatRemaining(state.remaining)}
        </p>

        {/* 가운데: 9:16 전신 가이드 (착장 영상이 나오기 전까지) */}
        {!remoteTrack && (
          <div
            aria-hidden
            // 위는 상태 줄 아래, 아래는 시작 버튼 위까지. 높이에 맞춰 9:16 폭이 정해진다
            className="absolute top-16 bottom-28 left-1/2 flex aspect-9/16 -translate-x-1/2 items-center justify-center"
          >
            <span className="absolute top-0 left-0 size-7 border-0 border-t border-l border-solid border-[#6B6B6B]" />
            <span className="absolute top-0 right-0 size-7 border-0 border-t border-r border-solid border-[#6B6B6B]" />
            <span className="absolute bottom-0 left-0 size-7 border-0 border-b border-l border-solid border-[#6B6B6B]" />
            <span className="absolute right-0 bottom-0 size-7 border-0 border-r border-b border-solid border-[#6B6B6B]" />
            {!hasVideo && (
              <span className="px-4 text-center text-sm break-keep text-[#8A8A8A]">
                이 안에 전신이 들어오게 서 주세요
              </span>
            )}
          </div>
        )}

        {/* 하단 가운데: 착장 시작 · 다시 시작 / 끝내기 */}
        <button
          type="button"
          onClick={running ? onStop : onStart}
          disabled={!running && (!canStart || state.dailyLimited)}
          className="absolute bottom-6 left-1/2 flex h-14 -translate-x-1/2 cursor-pointer items-center gap-3 border-0 bg-surface px-6 text-fg hover:bg-[#EDEFF4] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-surface"
        >
          {/* 버튼 이름은 "착장 시작" 처럼 글자만 — 기호 · MAX 60s 는 보이기만 */}
          <span className="text-base font-bold">
            <span aria-hidden>{running ? '■ ' : '● '}</span>
            {running ? '끝내기' : finished ? '다시 시작' : '착장 시작'}
          </span>
          {!running && (
            <span aria-hidden className="font-mono text-[11px] text-fg-muted">
              MAX 60s
            </span>
          )}
        </button>
      </div>

      {/* 시작 전 안내: 카메라 바로 아래 3칸 (위쪽 테두리 없음) */}
      <ol className="m-0 grid list-none border border-t-0 border-solid border-line-subtle p-0 sm:grid-cols-3">
        {NOTICES.map((notice, i) => (
          <li
            key={notice}
            className={cn(
              'flex flex-col gap-2 border-0 border-solid border-line-subtle px-6 py-5',
              i > 0 && 'max-sm:border-t sm:border-l',
            )}
          >
            <span className="font-display text-2xl leading-none text-fg-accent italic">
              {i + 1}
            </span>
            <span className="text-sm leading-[1.6] break-keep text-fg-secondary">{notice}</span>
          </li>
        ))}
      </ol>

      {/* .page 공용 p 여백을 피하려고 div */}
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
    </div>
  )
}
