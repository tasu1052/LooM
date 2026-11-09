import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { session } from '../../shared/auth/session'
import TryOnPage from '../../pages/TryOnPage'
import { TryOnSession, type TryOnEvent } from './signaling'
import { useTryOn } from './useTryOn'

/** BE 프록시 흉내: 보낸 메시지를 모으고 서버 메시지를 밀어 넣는다 */
class FakeSocket {
  static instances: FakeSocket[] = []
  readyState = 0
  sent: Record<string, unknown>[] = []
  onopen: (() => void) | null = null
  onmessage: ((e: { data: string }) => void) | null = null
  onclose: ((e: { code: number }) => void) | null = null
  onerror: (() => void) | null = null
  closedWith: number | null = null
  url: string
  constructor(url: string) {
    this.url = url
    FakeSocket.instances.push(this)
  }
  send(data: string) {
    this.sent.push(JSON.parse(data))
  }
  close(code: number) {
    this.closedWith = code
    this.readyState = WebSocket.CLOSED
  }
  open() {
    this.readyState = WebSocket.OPEN
    this.onopen?.()
  }
  push(message: Record<string, unknown>) {
    this.onmessage?.({ data: JSON.stringify(message) })
  }
  serverClose(code: number) {
    this.readyState = WebSocket.CLOSED
    this.onclose?.({ code })
  }
}

const fakeRoom = () => {
  const handlers: Record<string, (...args: unknown[]) => void> = {}
  return {
    on: vi.fn(
      (event: string, handler: (...args: unknown[]) => void) => (handlers[event] = handler),
    ),
    connect: vi.fn(async () => undefined),
    disconnect: vi.fn(async () => undefined),
    localParticipant: { publishTrack: vi.fn(async () => undefined) },
    handlers,
  }
}

const stream = () => {
  const track = { kind: 'video', stop: vi.fn() } as unknown as MediaStreamTrack
  return {
    getVideoTracks: () => [track],
    getTracks: () => [track],
    track,
  } as unknown as MediaStream & { track: MediaStreamTrack }
}

describe('TryOnSession (TRYON-01 시그널링)', () => {
  beforeEach(() => {
    FakeSocket.instances = []
  })

  function startSession(image?: string) {
    const events: TryOnEvent[] = []
    const room = fakeRoom()
    const media = stream()
    const tryOn = new TryOnSession({
      accessToken: 'jwt',
      stream: media,
      onEvent: (e) => events.push(e),
      url: 'ws://test/api/try-on/signal',
      createSocket: (url) => new FakeSocket(url) as unknown as WebSocket,
      createRoom: () => room as never,
    })
    if (image) tryOn.setImage(image)
    tryOn.start()
    return { tryOn, events, room, media, socket: FakeSocket.instances[0] }
  }

  it('authenticate → ready → livekit_join → 룸 join · 웹캠 publish, ready 전엔 set_image 를 보내지 않는다', async () => {
    const { events, room, media, socket } = startSession('AAAA')
    socket.open()
    expect(socket.sent).toEqual([{ type: 'authenticate', token: 'jwt' }])

    socket.push({ type: 'ready' })
    expect(socket.sent.slice(1)).toEqual([
      { type: 'livekit_join' },
      { type: 'set_image', image_data: 'AAAA' },
    ])
    expect(events).toContainEqual({ type: 'status', status: 'waiting' })

    socket.push({
      type: 'livekit_room_info',
      livekit_url: 'wss://lk',
      token: 'lk-token',
      room_name: 'r',
    })
    await vi.waitFor(() => expect(room.connect).toHaveBeenCalledWith('wss://lk', 'lk-token'))
    expect(room.localParticipant.publishTrack).toHaveBeenCalledWith(media.track, expect.anything())

    socket.push({ type: 'generation_started' })
    socket.push({ type: 'generation_tick', seconds: 3 })
    expect(events).toContainEqual({ type: 'status', status: 'live' })
    expect(events).toContainEqual({ type: 'tick', seconds: 3 })
  })

  it('코디를 바꾸면 set_image 를 다시 보낸다', () => {
    const { tryOn, socket } = startSession()
    socket.open()
    socket.push({ type: 'ready' })
    tryOn.setImage('BBBB')
    tryOn.setImage('CCCC')
    expect(socket.sent.filter((m) => m.type === 'set_image')).toEqual([
      { type: 'set_image', image_data: 'BBBB' },
      { type: 'set_image', image_data: 'CCCC' },
    ])
  })

  it('BE 가 30초에 닫으면 룸 · 웹캠을 정리하고 ended, 새 소켓을 만들지 않는다 (#77)', async () => {
    const { events, room, media, socket } = startSession()
    socket.open()
    socket.push({ type: 'ready' })
    socket.push({ type: 'livekit_room_info', livekit_url: 'wss://lk', token: 't' })
    await vi.waitFor(() => expect(room.connect).toHaveBeenCalled())

    socket.serverClose(1000)
    expect(room.disconnect).toHaveBeenCalled()
    expect(media.track.stop).toHaveBeenCalled()
    expect(events.at(-1)).toMatchObject({ type: 'status', status: 'ended' })
    expect(FakeSocket.instances).toHaveLength(1)
  })

  it('정책 위반(1008)으로 닫히면 error 상태와 안내', () => {
    const { events, socket } = startSession()
    socket.open()
    socket.serverClose(1008)
    expect(events.at(-1)).toMatchObject({ type: 'status', status: 'error' })
    expect((events.at(-1) as { detail: string }).detail).toContain('로그인')
  })

  it('사용자가 끝내면 소켓을 1000 으로 닫고 웹캠을 멈춘다', () => {
    const { tryOn, media, socket, events } = startSession()
    socket.open()
    tryOn.stop()
    expect(socket.closedWith).toBe(1000)
    expect(media.track.stop).toHaveBeenCalled()
    expect(events.at(-1)).toMatchObject({ type: 'status', status: 'ended' })
  })
})

describe('useTryOn', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    session.signOut()
  })

  it('카메라 권한 대기 중 화면을 떠나면 웹캠을 끄고 연결하지 않는다', async () => {
    let grant!: (s: MediaStream) => void
    vi.stubGlobal('isSecureContext', true)
    vi.stubGlobal('WebSocket', FakeSocket)
    vi.stubGlobal('navigator', {
      mediaDevices: { getUserMedia: () => new Promise<MediaStream>((r) => (grant = r)) },
    })
    session.signIn({ accessToken: 'jwt', expiresIn: 1800, onboardingCompleted: true })
    FakeSocket.instances = []

    const { result, unmount } = renderHook(() => useTryOn())
    act(() => void result.current.start(null))
    expect(result.current.state.phase).toBe('camera')
    unmount()

    const media = stream()
    grant(media)
    await vi.waitFor(() => expect(media.track.stop).toHaveBeenCalled())
    expect(FakeSocket.instances).toHaveLength(0)
  })
})

describe('TryOnPage', () => {
  const fetchMock = vi.fn<typeof fetch>()
  const outfitOf = (outfitId: number) => ({
    outfitId,
    closetOutfitId: null,
    createdAt: '2026-11-05T00:00:00Z',
    clothesList: {
      top: {
        clothesId: 1,
        name: '셔츠',
        price: '1000.00',
        imageUrl: null,
        purchaseUrl: null,
        category: 'TOP',
        available: true,
      },
    },
  })
  // 최신순 목록: #7 · #5 · #3
  const outfits = [outfitOf(7), outfitOf(5), outfitOf(3)]

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockResolvedValue(
      Response.json({
        data: { items: outfits, page: 0, size: 100, totalElements: 3, totalPages: 1 },
      }),
    )
    session.signIn({ accessToken: 'jwt', expiresIn: 1800, onboardingCompleted: true })
  })
  afterEach(() => {
    cleanup()
    session.signOut()
  })

  it('코디 목록을 불러와 ?outfitId 코디를 첫 장으로 보여주고 시작 버튼을 켠다', async () => {
    render(
      <MemoryRouter initialEntries={['/try-on?outfitId=5']}>
        <TryOnPage />
      </MemoryRouter>,
    )
    expect((await screen.findByText(/코디 #5/)).textContent).toContain('2 / 3')
    expect((screen.getByRole('button', { name: '착장 시작' }) as HTMLButtonElement).disabled).toBe(
      false,
    )
    expect(String(fetchMock.mock.calls[0][0])).toContain('/outfits?page=0&size=100')
  })

  it('‹ › 버튼과 ← → 키로 한 장씩 넘기고, 끝에서는 버튼이 꺼진다', async () => {
    render(
      <MemoryRouter initialEntries={['/try-on?outfitId=5']}>
        <TryOnPage />
      </MemoryRouter>,
    )
    await screen.findByText(/코디 #5/)
    const next = screen.getByRole('button', { name: '다음 코디' }) as HTMLButtonElement
    const prev = screen.getByRole('button', { name: '이전 코디' }) as HTMLButtonElement

    fireEvent.click(next)
    expect(screen.getByText(/코디 #3/).textContent).toContain('3 / 3')
    expect(next.disabled).toBe(true)

    fireEvent.keyDown(document, { key: 'ArrowLeft' })
    fireEvent.keyDown(document, { key: 'ArrowLeft' })
    expect(screen.getByText(/코디 #7/).textContent).toContain('1 / 3')
    expect(prev.disabled).toBe(true)
  })
})
