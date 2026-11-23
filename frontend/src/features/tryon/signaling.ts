import { Room, RoomEvent, Track } from 'livekit-client'

/**
 * TRYON-01 시그널링 (docs/api/tryon.md, #80). Decart SDK 는 쓰지 않는다 — SDK 는 api_key 를 쿼리에 넣고
 * 연결 직후 livekit_join 을 보내며 끊기면 자동 재연결해서 BE 프록시 계약(authenticate 선행 · ready 전 침묵 · 재연결 금지 #77)과 맞지 않는다.
 *
 * 흐름: WS 열림 → authenticate → ready → livekit_join → livekit_room_info → LiveKit 룸 join + 웹캠 publish → set_image
 * BE 가 인증 후 120초에 WS 를 닫으면 룸을 정리하고 끝난다. 재연결 없음.
 * 웹캠 스트림은 호출한 쪽(useTryOn) 것이다. 룸에는 트랙 사본을 올리고 끝날 때 사본만 멈춰서 카메라는 켜 둔다.
 */
export type TryOnStatus = 'connecting' | 'waiting' | 'live' | 'ended' | 'error'

/** BE 사용량 상한 종료 코드 (docs/api/tryon.md, #95, S15P31A104-130) */
export type TryOnLimit = 'already-active' | 'daily-limit' | 'busy'

const LIMITS: Record<number, { limit: TryOnLimit; detail: string }> = {
  4409: {
    limit: 'already-active',
    detail: '다른 창에서 착장이 진행 중이에요. 끝난 뒤 다시 시도해주세요.',
  },
  4429: {
    limit: 'daily-limit',
    detail: '오늘 착장 횟수를 모두 사용했어요. 내일 다시 이용해주세요.',
  },
  4503: { limit: 'busy', detail: '지금 이용자가 많아요. 잠시 후 다시 시도해주세요.' },
}

export type TryOnEvent =
  | { type: 'status'; status: TryOnStatus; detail?: string; limit?: TryOnLimit }
  | { type: 'remote-track'; track: MediaStreamTrack }
  | { type: 'queue'; position: number; size: number }
  | { type: 'tick'; seconds: number }
  | { type: 'image-ack'; ok: boolean; error?: string }

export type TryOnSessionOptions = {
  accessToken: string
  stream: MediaStream
  onEvent: (event: TryOnEvent) => void
  url?: string
  /** 테스트용 주입 */
  createSocket?: (url: string) => WebSocket
  createRoom?: () => Room
}

/** /api 프록시를 wss 로. VITE_API_BASE_URL 이 절대 URL 이면 그 호스트, 아니면 현재 출처 */
export function signalUrl() {
  const base = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')
  const url = new URL(`${base}/try-on/signal`, window.location.origin)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  return url.toString()
}

function defaultRoom() {
  return new Room({
    adaptiveStream: false,
    dynacast: false,
    // 자동 재연결 없음 (#77). BE 가 닫으면 끝
    reconnectPolicy: { nextRetryDelayInMs: () => null },
    publishDefaults: { videoCodec: 'h264' },
  })
}

export class TryOnSession {
  private socket: WebSocket | null = null
  private room: Room | null = null
  /**
   * 룸에 웹캠을 다 올렸다. 이때부터 set_image 를 보낸다. ready 직후에 보내면 Decart 가 생성을 시작하며
   * 이미지를 놓쳐 옷이 안 입혀질 때가 있다 (다시 시작 · 이미지 캐시로 합성이 빨리 끝날 때)
   */
  private publishing = false
  private closed = false
  private pendingImage: { image: string; prompt: string } | null = null
  /** 룸에 올린 웹캠 트랙 사본. LiveKit 은 disconnect 때 올린 트랙을 멈추므로 원본 대신 사본을 준다 */
  private published: MediaStreamTrack[] = []
  private readonly options: TryOnSessionOptions

  constructor(options: TryOnSessionOptions) {
    this.options = options
  }

  start() {
    const url = this.options.url ?? signalUrl()
    const socket = (this.options.createSocket ?? ((u: string) => new WebSocket(u)))(url)
    this.socket = socket
    this.emit({ type: 'status', status: 'connecting' })
    socket.onopen = () => this.send({ type: 'authenticate', token: this.options.accessToken })
    socket.onmessage = (message) => this.handle(String(message.data))
    socket.onerror = () => this.finish('error', '착장 서버에 연결하지 못했어요.')
    socket.onclose = (event) => {
      const limited = LIMITS[event.code]
      if (limited) {
        this.finish('error', limited.detail, limited.limit)
        return
      }
      this.finish(
        event.code === 1000 || event.code === 1001 ? 'ended' : 'error',
        event.code === 1000 || event.code === 1001
          ? '착장 시간이 끝났어요.'
          : event.code === 1008
            ? '착장을 시작할 수 없어요. 로그인 · 온보딩 상태를 확인해주세요.'
            : '연결이 끊겼어요.',
      )
    }
  }

  /**
   * 코디 참조 이미지(base64 JPEG, data: 접두사 없음)와 착장 프롬프트. 룸에 웹캠을 올리기 전이면 보관했다가 보낸다.
   * 세션 중 교체 가능 — 둘은 항상 한 메시지로 같이 보낸다 (S15P31A104-163). enhance_prompt 는 끄고
   * 우리가 쓴 문장이 그대로 쓰이게 한다.
   */
  setImage(base64: string, prompt: string) {
    this.pendingImage = { image: base64, prompt }
    if (this.publishing) this.flushImage()
  }

  stop() {
    this.finish('ended', '착장을 끝냈어요.')
  }

  private handle(raw: string) {
    let message: Record<string, unknown>
    try {
      message = JSON.parse(raw) as Record<string, unknown>
    } catch {
      return
    }
    switch (message.type) {
      case 'ready':
        // 이미지는 아직 보내지 않는다 — 룸에 웹캠을 올린 뒤 (joinRoom)
        this.send({ type: 'livekit_join' })
        this.emit({ type: 'status', status: 'waiting' })
        break
      case 'livekit_room_info':
        void this.joinRoom(String(message.livekit_url), String(message.token))
        break
      case 'queue_position':
        this.emit({
          type: 'queue',
          position: Number(message.position),
          size: Number(message.queue_size),
        })
        break
      case 'generation_started':
        this.emit({ type: 'status', status: 'live' })
        break
      case 'generation_tick':
        this.emit({ type: 'tick', seconds: Number(message.seconds) })
        break
      case 'generation_ended':
        this.finish('ended', `착장이 끝났어요 (${String(message.reason ?? 'done')}).`)
        break
      case 'set_image_ack':
        this.emit({
          type: 'image-ack',
          ok: message.success !== false,
          error: message.error ? String(message.error) : undefined,
        })
        break
      case 'error':
        this.finish('error', String(message.error ?? '착장 서버 오류'))
        break
    }
  }

  private async joinRoom(url: string, token: string) {
    if (this.closed) return
    const room = (this.options.createRoom ?? defaultRoom)()
    this.room = room
    room.on(RoomEvent.TrackSubscribed, (track) => {
      // 끝난 세션의 방이 정리 도중 늦게 보낸 영상은 버린다 — 다시 시작한 새 세션 화면을 덮지 않게
      if (this.closed) return
      if (track.kind === Track.Kind.Video)
        this.emit({ type: 'remote-track', track: track.mediaStreamTrack })
    })
    room.on(RoomEvent.Disconnected, () => this.finish('ended', '착장 영상이 끝났어요.'))
    try {
      await room.connect(url, token)
      for (const track of this.options.stream.getVideoTracks()) {
        if (this.closed) return
        const copy = track.clone()
        this.published.push(copy)
        await room.localParticipant.publishTrack(copy, { source: Track.Source.Camera })
      }
      if (this.closed) return
      // 웹캠이 올라간 뒤에야 코디 이미지를 보낸다. 그 전에 준비된 이미지는 여기서 나간다
      this.publishing = true
      this.flushImage()
    } catch {
      this.finish('error', '영상 연결에 실패했어요.')
    }
  }

  private flushImage() {
    if (this.pendingImage === null) return
    this.send({
      type: 'set_image',
      image_data: this.pendingImage.image,
      prompt: this.pendingImage.prompt,
      enhance_prompt: false,
    })
    this.pendingImage = null
  }

  private send(message: Record<string, unknown>) {
    if (this.closed || this.socket?.readyState !== WebSocket.OPEN) return
    this.socket.send(JSON.stringify(message))
  }

  private finish(status: 'ended' | 'error', detail: string, limit?: TryOnLimit) {
    if (this.closed) return
    this.closed = true
    const socket = this.socket
    this.socket = null
    if (socket) {
      socket.onclose = null
      socket.onerror = null
      if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)
        socket.close(1000)
    }
    void this.room?.disconnect()
    this.room = null
    this.published.forEach((track) => track.stop())
    this.published = []
    this.emit({ type: 'status', status, detail, ...(limit && { limit }) })
  }

  private emit(event: TryOnEvent) {
    this.options.onEvent(event)
  }
}
