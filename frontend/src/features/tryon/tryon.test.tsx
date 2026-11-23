import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { session } from '../../shared/auth/session'
import TryOnPage from '../../pages/TryOnPage'
import { TryOnSession, type TryOnEvent } from './signaling'
import { TryOnStage } from './components/TryOnStage'
import { useTryOn, type TryOnState } from './useTryOn'
import * as garmentImage from './garmentImage'

// 화면 테스트는 실제 LiveKit 룸 대신 바로 연결 · publish 되는 룸을 쓴다 (set_image 는 publish 뒤에 나간다)
vi.mock('livekit-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('livekit-client')>()
  class Room {
    localParticipant = { publishTrack: async () => undefined }
    on() {
      return this
    }
    async connect() {}
    async disconnect() {}
  }
  return { ...actual, Room }
})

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
  // 시그널링은 룸에 사본(clone)을 올리고 끝날 때 사본만 멈춘다
  const copy = { kind: 'video', stop: vi.fn() } as unknown as MediaStreamTrack
  const track = { kind: 'video', stop: vi.fn(), clone: () => copy } as unknown as MediaStreamTrack
  return {
    getVideoTracks: () => [track],
    getTracks: () => [track],
    track,
    copy,
  } as unknown as MediaStream & { track: MediaStreamTrack; copy: MediaStreamTrack }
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
    if (image) tryOn.setImage(image, 'PROMPT-A')
    tryOn.start()
    return { tryOn, events, room, media, socket: FakeSocket.instances[0] }
  }

  it('authenticate → ready → livekit_join → 룸 join · 웹캠 publish → set_image. 웹캠을 올리기 전엔 이미지를 보내지 않는다', async () => {
    const { events, room, media, socket } = startSession('AAAA')
    socket.open()
    expect(socket.sent).toEqual([{ type: 'authenticate', token: 'jwt' }])

    // 이미지가 미리 준비돼 있어도 ready 때는 보내지 않는다 — 다시 시작 때 옷이 안 입혀지던 원인
    socket.push({ type: 'ready' })
    expect(socket.sent.slice(1)).toEqual([{ type: 'livekit_join' }])
    expect(events).toContainEqual({ type: 'status', status: 'waiting' })

    socket.push({
      type: 'livekit_room_info',
      livekit_url: 'wss://lk',
      token: 'lk-token',
      room_name: 'r',
    })
    await vi.waitFor(() => expect(room.connect).toHaveBeenCalledWith('wss://lk', 'lk-token'))
    expect(room.localParticipant.publishTrack).toHaveBeenCalledWith(media.copy, expect.anything())
    // 웹캠을 올린 뒤에 이미지가 나간다
    await vi.waitFor(() =>
      expect(socket.sent.slice(2)).toEqual([
        { type: 'set_image', image_data: 'AAAA', prompt: 'PROMPT-A', enhance_prompt: false },
      ]),
    )

    socket.push({ type: 'generation_started' })
    socket.push({ type: 'generation_tick', seconds: 3 })
    expect(events).toContainEqual({ type: 'status', status: 'live' })
    expect(events).toContainEqual({ type: 'tick', seconds: 3 })
  })

  it('코디를 바꾸면 set_image 를 다시 보낸다', async () => {
    const { tryOn, room, socket } = startSession()
    socket.open()
    socket.push({ type: 'ready' })
    socket.push({ type: 'livekit_room_info', livekit_url: 'wss://lk', token: 't' })
    await vi.waitFor(() => expect(room.localParticipant.publishTrack).toHaveBeenCalled())
    await Promise.resolve() // publish 이후 처리까지
    tryOn.setImage('BBBB', 'PROMPT-B')
    tryOn.setImage('CCCC', 'PROMPT-C')
    // 코디를 바꿀 때마다 이미지와 프롬프트가 같은 메시지로 같이 나간다
    expect(socket.sent.filter((m) => m.type === 'set_image')).toEqual([
      { type: 'set_image', image_data: 'BBBB', prompt: 'PROMPT-B', enhance_prompt: false },
      { type: 'set_image', image_data: 'CCCC', prompt: 'PROMPT-C', enhance_prompt: false },
    ])
  })

  it('BE 가 120초에 닫으면 룸 · 올린 사본을 정리하고 ended, 카메라 원본은 두고 새 소켓을 만들지 않는다 (#77)', async () => {
    const { events, room, media, socket } = startSession()
    socket.open()
    socket.push({ type: 'ready' })
    socket.push({ type: 'livekit_room_info', livekit_url: 'wss://lk', token: 't' })
    await vi.waitFor(() => expect(room.connect).toHaveBeenCalled())

    socket.serverClose(1000)
    expect(room.disconnect).toHaveBeenCalled()
    expect(media.copy.stop).toHaveBeenCalled()
    expect(media.track.stop).not.toHaveBeenCalled()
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

  // BE 사용량 상한 (S15P31A104-130 · 131)
  it.each([
    [4409, 'already-active', '다른 창에서 착장이 진행 중이에요'],
    [4429, 'daily-limit', '오늘 착장 횟수를 모두 사용했어요'],
    [4503, 'busy', '지금 이용자가 많아요'],
  ])('사용량 상한 %i 로 닫히면 %s 안내, 재연결하지 않는다', (code, limit, text) => {
    const { events, media, socket } = startSession()
    socket.open()
    socket.serverClose(code)
    expect(events.at(-1)).toMatchObject({ type: 'status', status: 'error', limit })
    expect((events.at(-1) as { detail: string }).detail).toContain(text)
    expect(media.track.stop).not.toHaveBeenCalled() // 카메라는 useTryOn 이 끈다
    expect(FakeSocket.instances).toHaveLength(1)
  })

  it('사용자가 끝내면 소켓을 1000 으로 닫고 카메라 원본은 그대로 둔다', () => {
    const { tryOn, media, socket, events } = startSession()
    socket.open()
    tryOn.stop()
    expect(socket.closedWith).toBe(1000)
    expect(media.track.stop).not.toHaveBeenCalled()
    expect(events.at(-1)).toMatchObject({ type: 'status', status: 'ended' })
  })
})

describe('useTryOn', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    session.signOut()
  })

  it.each([
    ['NotAllowedError', '카메라 권한이 꺼져 있어요.'],
    ['NotReadableError', '카메라를 켜지 못했어요.'],
  ])('카메라 %s 오류를 안내한다', async (name, message) => {
    vi.stubGlobal('isSecureContext', true)
    vi.stubGlobal('WebSocket', FakeSocket)
    vi.stubGlobal('navigator', {
      mediaDevices: {
        getUserMedia: async () => {
          throw new DOMException('camera error', name)
        },
      },
    })
    session.signIn({ accessToken: 'jwt', expiresIn: 1800, onboardingCompleted: true })
    FakeSocket.instances = []
    const { result } = renderHook(() => useTryOn())
    await act(() => result.current.cameraOn())
    expect(result.current.state.phase).toBe('camera-denied')
    expect(result.current.state.camera).toBe('off')
    expect(result.current.state.message).toContain(message)
    act(() => result.current.start(null))
    expect(FakeSocket.instances).toHaveLength(0)
  })

  it('카메라 권한 대기 중 화면을 떠나면 늦게 온 웹캠을 끈다', async () => {
    let grant!: (s: MediaStream) => void
    vi.stubGlobal('isSecureContext', true)
    vi.stubGlobal('WebSocket', FakeSocket)
    vi.stubGlobal('navigator', {
      mediaDevices: { getUserMedia: () => new Promise<MediaStream>((r) => (grant = r)) },
    })
    session.signIn({ accessToken: 'jwt', expiresIn: 1800, onboardingCompleted: true })
    FakeSocket.instances = []

    const { result, unmount } = renderHook(() => useTryOn())
    act(() => void result.current.cameraOn())
    expect(result.current.state.camera).toBe('starting')
    unmount()

    const media = stream()
    grant(media)
    await vi.waitFor(() => expect(media.track.stop).toHaveBeenCalled())
    expect(FakeSocket.instances).toHaveLength(0)
  })

  it('오늘 횟수를 다 써서 4429 로 닫히면 다시 시작해도 연결하지 않는다', async () => {
    vi.stubGlobal('isSecureContext', true)
    vi.stubGlobal('WebSocket', FakeSocket)
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: async () => stream() } })
    session.signIn({ accessToken: 'jwt', expiresIn: 1800, onboardingCompleted: true })
    FakeSocket.instances = []

    const { result } = renderHook(() => useTryOn())
    await act(() => result.current.cameraOn())
    act(() => result.current.start(null))
    act(() => FakeSocket.instances[0].serverClose(4429))

    expect(result.current.state.dailyLimited).toBe(true)
    expect(result.current.state.message).toContain('오늘 착장 횟수')
    act(() => result.current.start(null))
    expect(FakeSocket.instances).toHaveLength(1)
    expect(result.current.state.phase).toBe('error')
  })

  function cameraReady() {
    const media = stream()
    vi.stubGlobal('isSecureContext', true)
    vi.stubGlobal('WebSocket', FakeSocket)
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: async () => media } })
    session.signIn({ accessToken: 'jwt', expiresIn: 1800, onboardingCompleted: true })
    FakeSocket.instances = []
    return media
  }

  it('카메라가 꺼져 있으면 착장을 시작하지 않는다', () => {
    cameraReady()
    const { result } = renderHook(() => useTryOn())
    act(() => result.current.start(null))
    expect(FakeSocket.instances).toHaveLength(0)
  })

  it('착장을 끝내도 카메라는 켜져 있고 바로 다시 시작할 수 있다', async () => {
    const media = cameraReady()
    const { result } = renderHook(() => useTryOn())
    await act(() => result.current.cameraOn())
    expect(result.current.state.camera).toBe('on')
    expect(result.current.state.localStream).toBe(media)

    act(() => result.current.start(null))
    act(() => FakeSocket.instances[0].open())
    act(() => result.current.stop())
    expect(FakeSocket.instances[0].closedWith).toBe(1000)
    expect(result.current.state.phase).toBe('ended')
    expect(result.current.state.camera).toBe('on')
    expect(media.track.stop).not.toHaveBeenCalled()

    act(() => result.current.start(null))
    expect(FakeSocket.instances).toHaveLength(2)
  })

  it('착장 중 카메라를 끄면 착장도 끝나고 웹캠을 멈춘다', async () => {
    const media = cameraReady()
    const { result } = renderHook(() => useTryOn())
    await act(() => result.current.cameraOn())
    act(() => result.current.start(null))
    act(() => FakeSocket.instances[0].open())
    act(() => result.current.cameraOff())
    expect(FakeSocket.instances[0].closedWith).toBe(1000)
    expect(result.current.state.phase).toBe('ended')
    expect(result.current.state.camera).toBe('off')
    expect(result.current.state.localStream).toBeNull()
    expect(media.track.stop).toHaveBeenCalled()
  })
})

describe('TryOnStage', () => {
  afterEach(cleanup)
  const handlers = {
    onCameraOn: vi.fn(),
    onCameraOff: vi.fn(),
    onStart: vi.fn(),
    onStop: vi.fn(),
  }

  const finished = (dailyLimited: boolean): TryOnState => ({
    phase: 'error',
    camera: 'on',
    message: dailyLimited
      ? '오늘 착장 횟수를 모두 사용했어요. 내일 다시 이용해주세요.'
      : '연결이 끊겼어요.',
    queue: null,
    seconds: 0,
    imageNotice: '',
    appliedId: null,
    applying: false,
    localStream: null,
    remoteTrack: null,
    dailyLimited,
  })

  it('4429 로 끝나면 안내를 보이고 다시 시작 버튼을 끈다', () => {
    render(<TryOnStage state={finished(true)} canStart {...handlers} />)
    expect(screen.getByRole('alert').textContent).toContain('오늘 착장 횟수')
    expect((screen.getByRole('button', { name: '다시 시작' }) as HTMLButtonElement).disabled).toBe(
      true,
    )
  })

  it('카메라가 꺼져 있으면 착장 시작을 막고 카메라 켜기를 보여준다', () => {
    render(
      <TryOnStage
        state={{ ...finished(false), phase: 'idle', camera: 'off', message: '' }}
        canStart
        {...handlers}
      />,
    )
    expect((screen.getByRole('button', { name: '착장 시작' }) as HTMLButtonElement).disabled).toBe(
      true,
    )
    fireEvent.click(screen.getByRole('button', { name: '카메라 켜기' }))
    expect(handlers.onCameraOn).toHaveBeenCalled()
  })

  it('다른 이유로 끝나면 다시 시작할 수 있다', () => {
    render(<TryOnStage state={finished(false)} canStart {...handlers} />)
    expect((screen.getByRole('button', { name: '다시 시작' }) as HTMLButtonElement).disabled).toBe(
      false,
    )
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

  it('코디 목록을 불러와 ?outfitId 코디를 첫 장으로 보여주고, 카메라를 켜면 시작 버튼을 켠다', async () => {
    vi.stubGlobal('isSecureContext', true)
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: async () => stream() } })
    render(
      <MemoryRouter initialEntries={['/try-on?outfitId=5']}>
        <TryOnPage />
      </MemoryRouter>,
    )
    expect(await screen.findByText('2 / 3')).toBeTruthy() // 목록 #7 · #5 · #3 중 #5
    const startButton = screen.getByRole('button', { name: '착장 시작' }) as HTMLButtonElement
    expect(startButton.disabled).toBe(true) // 카메라 전
    fireEvent.click(screen.getByRole('button', { name: '카메라 켜기' }))
    await screen.findByRole('button', { name: '카메라 끄기' })
    expect(startButton.disabled).toBe(false)
    expect(String(fetchMock.mock.calls[0][0])).toContain('/outfits?page=0&size=100')
    vi.unstubAllGlobals()
  })

  it('이미지를 합칠 수 없는 코디는 다른 코디를 고르도록 안내한다', async () => {
    vi.stubGlobal('isSecureContext', true)
    vi.stubGlobal('WebSocket', FakeSocket)
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: async () => stream() } })
    FakeSocket.instances = []
    const validOutfit = {
      ...outfitOf(3),
      clothesList: {
        top: { ...outfitOf(3).clothesList.top, imageUrl: 'https://example.test/shirt.jpg' },
      },
    }
    fetchMock.mockResolvedValueOnce(
      Response.json({
        data: {
          items: [outfitOf(5), validOutfit],
          page: 0,
          size: 100,
          totalElements: 2,
          totalPages: 1,
        },
      }),
    )
    render(
      <MemoryRouter initialEntries={['/try-on?outfitId=5']}>
        <TryOnPage />
      </MemoryRouter>,
    )
    await screen.findByText('1 / 2') // #5
    fireEvent.click(screen.getByRole('button', { name: '카메라 켜기' }))
    await screen.findByRole('button', { name: '카메라 끄기' })
    fireEvent.click(screen.getByRole('button', { name: '착장 시작' }))
    expect(
      await screen.findByText('코디 이미지를 불러오지 못했어요. 다른 코디를 골라주세요.'),
    ).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '다음 코디' }))
    expect(screen.getByText('2 / 2')).toBeTruthy() // #3
    vi.unstubAllGlobals()
  })

  it('‹ › 버튼과 ← → 키로 한 장씩 넘기고, 끝에서는 처음으로 돈다', async () => {
    render(
      <MemoryRouter initialEntries={['/try-on?outfitId=5']}>
        <TryOnPage />
      </MemoryRouter>,
    )
    await screen.findByText('2 / 3')
    const next = screen.getByRole('button', { name: '다음 코디' })
    const prev = screen.getByRole('button', { name: '이전 코디' })

    fireEvent.click(next)
    expect(screen.getByText('3 / 3')).toBeTruthy()
    fireEvent.click(next) // 마지막 → 처음
    expect(screen.getByText('1 / 3')).toBeTruthy()

    fireEvent.keyDown(document, { key: 'ArrowLeft' }) // 처음 → 마지막
    expect(screen.getByText('3 / 3')).toBeTruthy()
    fireEvent.click(prev)
    expect(screen.getByText('2 / 3')).toBeTruthy()
  })

  it('‹ › 는 미리보기만, [코디 입기] 를 눌러야 set_image 를 보낸다 (S15P31A104-153)', async () => {
    vi.stubGlobal('isSecureContext', true)
    vi.stubGlobal('WebSocket', FakeSocket)
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: async () => stream() } })
    FakeSocket.instances = []
    const compose = vi
      .spyOn(garmentImage, 'composeOutfitImage')
      .mockImplementation(async (list) => `IMG${list.top?.clothesId}`)
    render(
      <MemoryRouter initialEntries={['/try-on?outfitId=5']}>
        <TryOnPage />
      </MemoryRouter>,
    )
    await screen.findByText('2 / 3') // #5
    const apply = screen.getByRole('button', { name: '이 코디 입기' }) as HTMLButtonElement
    expect(apply.disabled).toBe(true) // 세션 전

    fireEvent.click(screen.getByRole('button', { name: '카메라 켜기' }))
    await screen.findByRole('button', { name: '카메라 끄기' })
    fireEvent.click(screen.getByRole('button', { name: '착장 시작' }))
    await vi.waitFor(() => expect(FakeSocket.instances).toHaveLength(1))
    const socket = FakeSocket.instances[0]
    await act(async () => {
      socket.open()
      socket.push({ type: 'ready' })
      socket.push({ type: 'livekit_room_info', livekit_url: 'wss://lk', token: 't' })
    })
    const sent = () => socket.sent.filter((m) => m.type === 'set_image')
    await vi.waitFor(() => expect(sent()).toHaveLength(1)) // 시작 = 보는 코디 적용
    expect(apply.disabled).toBe(true) // 같은 코디

    fireEvent.click(screen.getByRole('button', { name: '다음 코디' }))
    expect(screen.getByText('3 / 3')).toBeTruthy() // #3
    expect(apply.disabled).toBe(false)
    expect(sent()).toHaveLength(1) // 넘기기만으론 안 보냄

    fireEvent.click(apply)
    await vi.waitFor(() => expect(sent()).toHaveLength(2))
    expect(compose).toHaveBeenCalledTimes(2)
    expect(apply.disabled).toBe(true)

    // Decart 가 거절하면 같은 코디를 다시 시도할 수 있다
    act(() => socket.push({ type: 'set_image_ack', success: false, error: 'bad image' }))
    expect(apply.disabled).toBe(false)
    compose.mockRestore()
    vi.unstubAllGlobals()
  })

  it('판매 종료 단품이 든 코디는 시작 · 코디 입기를 막고 안내한다 (S15P31A104-179)', async () => {
    const sold = outfitOf(9)
    sold.clothesList.top = { ...sold.clothesList.top, available: false }
    fetchMock.mockResolvedValueOnce(
      Response.json({
        data: { items: [sold], page: 0, size: 100, totalElements: 1, totalPages: 1 },
      }),
    )
    render(
      <MemoryRouter initialEntries={['/try-on']}>
        <TryOnPage />
      </MemoryRouter>,
    )
    await screen.findByText('1 / 1')
    expect(screen.getByRole('alert').textContent).toContain('판매 종료된 옷이 있어')
    expect(
      (screen.getByRole('button', { name: '이 코디 입기' }) as HTMLButtonElement).disabled,
    ).toBe(true)
    // 카메라는 켤 수 있지만 착장 시작은 막힌다
    vi.stubGlobal('isSecureContext', true)
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: async () => stream() } })
    fireEvent.click(screen.getByRole('button', { name: '카메라 켜기' }))
    const start = (await screen.findByRole('button', { name: '착장 시작' })) as HTMLButtonElement
    expect(start.disabled).toBe(true)
    vi.unstubAllGlobals()
  })

  it('코디가 없으면 옷장으로 보낸다 (S15P31A104-164)', async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({ data: { items: [], page: 0, size: 100, totalElements: 0, totalPages: 0 } }),
    )
    render(
      <MemoryRouter initialEntries={['/try-on']}>
        <TryOnPage />
      </MemoryRouter>,
    )
    await screen.findByText(/아직 코디가 없어요/)
    expect(screen.getByRole('link', { name: '코디 만들기' }).getAttribute('href')).toBe('/closet')
  })
})
