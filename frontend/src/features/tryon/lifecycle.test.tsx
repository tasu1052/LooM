import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { session } from '../../shared/auth/session'
import type { OutfitResponse } from '../outfit/types'
import * as garmentImage from './garmentImage'
import { useTryOn } from './useTryOn'

/** 착장 연결 → 종료 → 다시 시작 상태 흐름 점검 */

class FakeSocket {
  static instances: FakeSocket[] = []
  readyState = 0
  sent: Record<string, unknown>[] = []
  closedWith: number | null = null
  onopen: (() => void) | null = null
  onmessage: ((e: { data: string }) => void) | null = null
  onclose: ((e: { code: number }) => void) | null = null
  onerror: (() => void) | null = null
  constructor() {
    FakeSocket.instances.push(this)
  }
  send(data: string) {
    this.sent.push(JSON.parse(data))
  }
  close(code: number) {
    this.closedWith = code
    this.readyState = 3
  }
  open() {
    this.readyState = 1
    this.onopen?.()
  }
  push(message: Record<string, unknown>) {
    // 브라우저 WebSocket 은 OPEN 이 아니면 메시지를 버린다
    if (this.readyState !== 1) return
    this.onmessage?.({ data: JSON.stringify(message) })
  }
}

// vi.mock 이 파일 맨 위로 올라가므로 가짜 룸도 같이 올린다
const { rooms, FakeRoom } = vi.hoisted(() => {
  type Handler = (...args: unknown[]) => void
  const rooms: InstanceType<typeof FakeRoom>[] = []
  class FakeRoom {
    handlers = new Map<string, Handler>()
    connect = vi.fn(async () => {})
    disconnect = vi.fn(async () => {})
    localParticipant = { publishTrack: vi.fn(async () => {}) }
    constructor() {
      rooms.push(this)
    }
    on(event: string, handler: Handler) {
      this.handlers.set(event, handler)
      return this
    }
    fire(event: string, ...args: unknown[]) {
      this.handlers.get(event)?.(...args)
    }
  }
  return { rooms, FakeRoom }
})

vi.mock('livekit-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('livekit-client')>()
  return { ...actual, Room: FakeRoom }
})

const webcam = () => {
  const copies: MediaStreamTrack[] = []
  const track = {
    kind: 'video',
    stop: vi.fn(),
    clone: () => {
      const copy = { kind: 'video', stop: vi.fn() } as unknown as MediaStreamTrack
      copies.push(copy)
      return copy
    },
  } as unknown as MediaStreamTrack
  return {
    getVideoTracks: () => [track],
    getTracks: () => [track],
    track,
    copies,
  } as unknown as MediaStream & { track: MediaStreamTrack; copies: MediaStreamTrack[] }
}

const outfit = { outfitId: 1, closetOutfitId: null, clothesList: {} } as unknown as OutfitResponse
const setImages = (s: FakeSocket) => s.sent.filter((m) => m.type === 'set_image')

describe('착장 상태 흐름: 시작 → 종료 → 다시 시작', () => {
  let media: ReturnType<typeof webcam>

  beforeEach(() => {
    FakeSocket.instances = []
    rooms.length = 0
    media = webcam()
    vi.stubGlobal('isSecureContext', true)
    vi.stubGlobal('WebSocket', Object.assign(FakeSocket, { OPEN: 1, CONNECTING: 0 }))
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: async () => media } })
    vi.spyOn(garmentImage, 'composeOutfitImage').mockResolvedValue('IMG')
    session.signIn({ accessToken: 'jwt', expiresIn: 1800, onboardingCompleted: true })
  })
  afterEach(() => {
    session.signOut()
    vi.unstubAllGlobals()
  })

  /** 소켓 열고 ready → 룸 정보 → publish 까지 */
  async function connect(result: { current: ReturnType<typeof useTryOn> }, socket: FakeSocket) {
    await act(async () => {
      socket.open()
      socket.push({ type: 'ready' })
      socket.push({ type: 'livekit_room_info', livekit_url: 'wss://lk', token: 't' })
    })
    await act(async () => {
      socket.push({ type: 'generation_started' })
    })
    expect(result.current.state.phase).toBe('live')
  }

  it('1회차 연결 → 종료 → 2회차 연결이 각각 깨끗하게 된다', async () => {
    const { result } = renderHook(() => useTryOn())

    // 카메라 켜기
    await act(() => result.current.cameraOn())
    expect(result.current.state.camera).toBe('on')
    expect(result.current.state.phase).toBe('idle')

    // ── 1회차 착장 시작
    act(() => result.current.start(outfit))
    expect(result.current.state.phase).toBe('connecting')
    expect(FakeSocket.instances).toHaveLength(1)
    const first = FakeSocket.instances[0]
    await connect(result, first)
    expect(first.sent[0]).toEqual({ type: 'authenticate', token: 'jwt' })
    expect(rooms).toHaveLength(1)
    expect(rooms[0].connect).toHaveBeenCalledTimes(1)
    expect(setImages(first)).toHaveLength(1)
    expect(result.current.state.appliedId).toBe(1)

    // ── 착장 종료
    act(() => result.current.stop())
    expect(first.closedWith).toBe(1000) // 소켓 끊김
    expect(rooms[0].disconnect).toHaveBeenCalled() // 영상 방 나감
    expect(media.copies[0].stop).toHaveBeenCalled() // 올린 사본 정리
    expect(media.track.stop).not.toHaveBeenCalled() // 카메라 원본은 그대로
    expect(result.current.state.phase).toBe('ended')
    expect(result.current.state.camera).toBe('on')
    expect(result.current.state.localStream).toBe(media)
    expect(result.current.state.remoteTrack).toBeNull()
    expect(result.current.state.appliedId).toBeNull()

    // ── 다시 시작
    act(() => result.current.start(outfit))
    expect(result.current.state.phase).toBe('connecting')
    expect(FakeSocket.instances).toHaveLength(2) // 새 소켓
    const second = FakeSocket.instances[1]
    await connect(result, second)
    expect(rooms).toHaveLength(2) // 새 영상 방
    expect(rooms[1].connect).toHaveBeenCalledTimes(1)
    expect(setImages(second)).toHaveLength(1) // 옷 이미지도 다시 보냄
    expect(result.current.state.appliedId).toBe(1)

    // 1회차 소켓 · 방은 다시 쓰이지 않는다
    expect(setImages(first)).toHaveLength(1)
    expect(rooms[0].connect).toHaveBeenCalledTimes(1)

    // ── 2회차도 종료
    act(() => result.current.stop())
    expect(second.closedWith).toBe(1000)
    expect(rooms[1].disconnect).toHaveBeenCalled()
    expect(result.current.state.phase).toBe('ended')
  })

  it('종료한 1회차 방이 늦게 보낸 영상은 2회차 화면을 덮지 않는다', async () => {
    const { result } = renderHook(() => useTryOn())
    await act(() => result.current.cameraOn())

    act(() => result.current.start(outfit))
    await connect(result, FakeSocket.instances[0])
    act(() => result.current.stop())

    act(() => result.current.start(outfit))
    await connect(result, FakeSocket.instances[1])
    const fresh = { kind: 'video', id: 'new' }
    act(() => rooms[1].fire('trackSubscribed', { kind: 'video', mediaStreamTrack: fresh }))
    expect(result.current.state.remoteTrack).toBe(fresh)

    // 1회차 방이 정리 도중 늦게 트랙 이벤트를 보낸 경우
    const stale = { kind: 'video', id: 'old' }
    act(() => rooms[0].fire('trackSubscribed', { kind: 'video', mediaStreamTrack: stale }))
    expect(result.current.state.remoteTrack).toBe(fresh)
    // 1회차 방이 늦게 끊김 이벤트를 보낸 경우 — 2회차가 끝나면 안 된다
    act(() => rooms[0].fire('disconnected'))
    expect(result.current.state.phase).toBe('live')
  })

  it('연결 중(ready 전)에 종료해도 끊기고, 다시 시작하면 새로 연결된다', async () => {
    const { result } = renderHook(() => useTryOn())
    await act(() => result.current.cameraOn())

    act(() => result.current.start(outfit))
    const first = FakeSocket.instances[0]
    act(() => result.current.stop())
    expect(first.closedWith).toBe(1000)
    expect(result.current.state.phase).toBe('ended')

    act(() => result.current.start(outfit))
    expect(FakeSocket.instances).toHaveLength(2)
    await connect(result, FakeSocket.instances[1])
    expect(setImages(FakeSocket.instances[1])).toHaveLength(1)
  })

  it('착장 중 카메라를 끄면 착장도 끊기고, 다시 켜서 시작하면 새로 연결된다', async () => {
    const { result } = renderHook(() => useTryOn())
    await act(() => result.current.cameraOn())
    act(() => result.current.start(outfit))
    await connect(result, FakeSocket.instances[0])

    act(() => result.current.cameraOff())
    expect(FakeSocket.instances[0].closedWith).toBe(1000)
    expect(rooms[0].disconnect).toHaveBeenCalled()
    expect(media.track.stop).toHaveBeenCalled() // 카메라 원본도 끔
    expect(result.current.state.camera).toBe('off')
    expect(result.current.state.phase).toBe('ended')

    await act(() => result.current.cameraOn())
    act(() => result.current.start(outfit))
    expect(FakeSocket.instances).toHaveLength(2)
    await connect(result, FakeSocket.instances[1])
    expect(setImages(FakeSocket.instances[1])).toHaveLength(1)
  })

  it('착장 시작을 연달아 눌러도 연결은 하나', async () => {
    const { result } = renderHook(() => useTryOn())
    await act(() => result.current.cameraOn())
    act(() => {
      result.current.start(outfit)
      result.current.start(outfit)
    })
    expect(FakeSocket.instances).toHaveLength(1)
  })
})
